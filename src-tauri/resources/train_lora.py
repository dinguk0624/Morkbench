import argparse
import json
import os
import sys


def fail(message):
    print(f"ERROR: {message}", file=sys.stderr, flush=True)
    raise SystemExit(2)


def read_examples(path):
    examples = []
    with open(path, "r", encoding="utf-8") as dataset:
        for line_number, line in enumerate(dataset, start=1):
            if not line.strip():
                continue
            if len(examples) >= 100_000:
                fail("The dataset exceeds the 100,000-example limit.")
            try:
                row = json.loads(line)
            except json.JSONDecodeError as error:
                fail(f"Invalid JSON on line {line_number}: {error}")
            if not isinstance(row, dict):
                fail(f"Line {line_number} must be a JSON object.")
            if isinstance(row.get("text"), str) and row["text"].strip():
                examples.append(row["text"].strip())
            elif isinstance(row.get("messages"), list):
                messages = row["messages"]
                if messages:
                    text = "\n".join(
                        f'{message.get("role", "user")}: {message.get("content", "")}'
                        for message in messages
                        if isinstance(message, dict)
                    ).strip()
                    if text:
                        examples.append(text)
            else:
                fail(f"Line {line_number} must contain non-empty `text` or `messages`.")
    if not examples:
        fail("The dataset has no valid examples.")
    return examples


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--dataset", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()

    try:
        import torch
        from peft import LoraConfig, TaskType, get_peft_model
        from torch.utils.data import Dataset
        from transformers import (
            AutoModelForCausalLM,
            AutoTokenizer,
            Trainer,
            TrainingArguments,
        )
    except ImportError as error:
        fail(
            "Training packages are missing. Install a PyTorch build for your device, "
            "then install transformers, peft, and accelerate. "
            f"Missing import: {error}"
        )

    examples = read_examples(args.dataset)
    print(f"Loading {args.model} without remote custom code.", flush=True)
    tokenizer = AutoTokenizer.from_pretrained(args.model, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    if tokenizer.pad_token is None:
        fail("The selected tokenizer has no padding or end-of-sequence token.")
    model = AutoModelForCausalLM.from_pretrained(
        args.model,
        trust_remote_code=False,
        use_safetensors=True,
        torch_dtype="auto",
    )

    available_modules = {
        name.rsplit(".", 1)[-1]
        for name, module in model.named_modules()
        if isinstance(module, torch.nn.Linear)
    }
    candidates = ("q_proj", "v_proj", "query", "value", "c_attn")
    target_modules = [name for name in candidates if name in available_modules]
    if not target_modules:
        fail("No supported attention projection layers were found for LoRA.")
    model = get_peft_model(
        model,
        LoraConfig(
            task_type=TaskType.CAUSAL_LM,
            r=8,
            lora_alpha=16,
            lora_dropout=0.05,
            target_modules=target_modules,
        ),
    )
    model.print_trainable_parameters()

    class TextDataset(Dataset):
        def __len__(self):
            return len(examples)

        def __getitem__(self, index):
            return tokenizer(
                examples[index],
                truncation=True,
                max_length=512,
                padding="max_length",
                return_tensors="pt",
            )

    class SqueezeBatch:
        def __call__(self, features):
            batch = {
                key: torch.cat([feature[key] for feature in features], dim=0)
                for key in features[0]
            }
            batch["labels"] = batch["input_ids"].clone()
            batch["labels"][batch["attention_mask"] == 0] = -100
            return batch

    os.makedirs(args.output, exist_ok=True)
    training = TrainingArguments(
        output_dir=args.output,
        num_train_epochs=1,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=4,
        learning_rate=2e-4,
        logging_steps=1,
        save_strategy="epoch",
        report_to="none",
        fp16=torch.cuda.is_available(),
        dataloader_num_workers=0,
    )
    trainer = Trainer(
        model=model,
        args=training,
        train_dataset=TextDataset(),
        data_collator=SqueezeBatch(),
    )
    print(f"Starting one-epoch LoRA fine-tuning on {len(examples)} examples.", flush=True)
    trainer.train()
    trainer.save_model(args.output)
    tokenizer.save_pretrained(args.output)
    print(f"Training finished. Adapter saved to {args.output}", flush=True)


if __name__ == "__main__":
    main()
