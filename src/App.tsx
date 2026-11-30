import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import "./App.css";

type Page = "overview" | "hardware" | "training" | "rag" | "trainers";
type TrainingMode = "pretrain" | "finetune";
const supportedLanguages = ["tr", "en", "zh-CN", "zh-TW", "ja", "ko", "es", "de", "fr", "pt-BR"] as const;
type Language = typeof supportedLanguages[number];

function isLanguage(value: string | null): value is Language {
  return value !== null && supportedLanguages.some((language) => language === value);
}

const englishTranslations: Record<string, string> = {
  "WORKSPACE": "WORKSPACE",
  "Genel Bakış": "Overview",
  "Donanım Taraması": "Hardware Scan",
  "Model Eğitimi": "Model Training",
  "Bilgi Tabanı": "Knowledge Base",
  "Eğitim Araçları": "Trainer Catalog",
  "Çalışma Alanı": "Workspace",
  "Yerel-öncelikli": "Local-first",
  "Yardım": "Help",
  "Uygulama dili": "App language",
  "Model boyutu, 0.1B ile 100B": "Model size, from 0.1B to 100B",
  "Geçerli değer": "Valid value",
  "Ana gezinme": "Main navigation",
  "Morkbench ana sayfa": "Morkbench home",
  "Bilgisayar bağlantısı": "Computer status",
  "Donanım denetimi bekliyor": "Hardware scan pending",
  "CPU iş parçacığı · tarandı": "CPU threads · scanned",
  "Yerel çalışma alanı": "Local workspace",
  "Ücretsiz · Kişisel": "Free · Personal",
  "MODEL DEVELOPMENT, MADE APPROACHABLE": "MODEL DEVELOPMENT, MADE APPROACHABLE",
  "Kendi modelini": "Start understanding",
  "anlamaya başla.": "your own model.",
  "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "Train local models, adapt them to your data, or get answers grounded in your documents. Morkbench turns complex steps into a clear workflow.",
  "Yeni eğitim planı": "New training plan",
  "Yerel akışlar bağlandı.": "Local workflows are connected.",
  "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "TXT/Markdown RAG and LoRA fine-tuning are available; Python ML dependencies are required.",
  "ÖNİZLEME": "PREVIEW",
  "BAŞLAMAK İÇİN": "GET STARTED",
  "Fikirden çalışan": "From idea to a working",
  "model akışına.": "model workflow.",
  "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "Choose what you want to do; Morkbench will show the steps and resources you need.",
  "Eğitim akışını kur": "Set up a training workflow",
  "YOLLAR": "PATHS",
  "Nasıl başlamak istersin?": "How would you like to start?",
  "03 seçenek": "03 options",
  "Sıfırdan eğit": "Train from scratch",
  "Küçük bir modelin nasıl öğrendiğini keşfet.": "Explore how a small model learns.",
  "Boyutunu seç": "Choose a size",
  "Modeli uyarla": "Adapt a model",
  "LoRA veya fine-tuning ile davranışını değiştir.": "Change its behavior with LoRA or fine-tuning.",
  "Belgelerini bağla": "Connect your documents",
  "RAG ile kendi kaynaklarından cevap al.": "Get answers from your sources with RAG.",
  "ARAÇ KATALOĞU": "TRAINER CATALOG",
  "Öğrenerek inşa et": "Build as you learn",
  "Tüm araçlar": "All trainers",
  "GitHub’dan gelen açık eğitim örneği": "Open training example from GitHub",
  "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "Example workflows for training a small LLM from scratch through SFT and LoRA.",
  "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "LoRA and other parameter-efficient fine-tuning methods for compatible open models.",
  "parametre": "parameters",
  "ÖNE ÇIKAN": "FEATURED",
  "Eğitim araçlarını aç": "Open trainer catalog",
  "TRAINING WORKSPACE": "TRAINING WORKSPACE",
  "Eğitim akışını kur.": "Set up a training workflow.",
  "Önce amacını seç. Morkbench, model boyutunu ve çalışma ortamını ona göre açıklar.": "Choose your goal first. Morkbench will explain model size and the environment accordingly.",
  "Yöntem": "Method",
  "Model": "Model",
  "Veri ve donanım": "Data and hardware",
  "Gözden geçir": "Review",
  "Ne yapmak istiyorsun?": "What do you want to do?",
  "Başlangıç akışı yöntemine göre şekillenir.": "Your workflow depends on the method you choose.",
  "Küçük bir dil modelini veriyle baştan eğit. Öğrenme ve deney için.": "Train a small language model from scratch with data, for learning and experimentation.",
  "Hazır bir modeli kendi örneklerinle uyarla. LoRA daha az kaynak kullanabilir.": "Adapt an existing model with your examples. LoRA can use fewer resources.",
  "Model boyutunu seç": "Choose model size",
  "Parametre sayısı arttıkça kapasite ve kaynak ihtiyacı genellikle artar.": "More parameters generally mean greater capacity and resource requirements.",
  "Hazır model boyutu": "Preset model size",
  " parametre": " parameters",
  "Özel boyut…": "Custom size…",
  "Boyut aralığı": "Size range",
  "özel": "custom",
  "Kendi parametre boyutun (B)": "Custom parameter size (B)",
  "Geçersiz değer": "Invalid value",
  "0B geçerli değildir; özel boyut 0.1B ile 100B arasında, 0.1B adımlarla seçilir.": "0B is not valid. Choose a custom size from 0.1B to 100B in 0.1B increments.",
  "0.1B–100B aralığında, onda bir hassasiyetinde bir değer gir.": "Enter a value from 0.1B to 100B in 0.1B increments.",
  "Kesin donanım gereksinimi henüz hesaplanmıyor.": "Exact hardware requirements are not calculated yet.",
  "RAM/VRAM; yöntem, veri, batch size, quantization ve araç sürümüne göre değişir.": "RAM/VRAM needs vary by method, data, batch size, quantization, and tool version.",
  "Nerede çalışsın?": "Where should it run?",
  "İşlem başlamadan önce sağlayıcı, maliyet ve veri akışını göstereceğiz.": "We will show the provider, cost, and data flow before processing starts.",
  "Bu bilgisayarda": "On this computer",
  "Yerel donanımını kullan": "Use your local hardware",
  "Bulut API": "Cloud API",
  "Destekleyen sağlayıcılarda": "With supported providers",
  "Yerel LoRA fine-tuning çalıştırıcısı bağlandı. Model ağırlıkları açık onaydan sonra indirilir; veri dosyan bilgisayarında kalır.": "The local LoRA fine-tuning runner is connected. Model weights download only after confirmation; your dataset stays on this computer.",
  "Bulut fine-tuning bu sürümde bağlı değil. API seçeneği yalnızca plan taslağı oluşturur; sağlayıcıya istek göndermez.": "Cloud fine-tuning is not connected in this version. The API option only creates a draft plan and sends no provider request.",
  "Fine-tuning girdileri": "Fine-tuning inputs",
  "LoRA, mevcut bir causal language model üzerinde çalışır.": "LoRA works with an existing causal language model.",
  "Hugging Face model kimliği": "Hugging Face model ID",
  "JSONL eğitim dosyası": "JSONL training file",
  "Dosya seç": "Choose file",
  "Her satırda text veya messages alanı beklenir.": "Each line must contain a text or messages field.",
  "Seçilen {size} yalnızca hedef boyut önerisidir; gerçek parametre sayısını temel model kimliği belirler. Bu bilgisayardaki Python ortamında torch, transformers, peft ve accelerate kurulu olmalı.": "The selected {size} is only a target-size estimate; the base model ID determines the actual parameter count. torch, transformers, peft, and accelerate must be installed in this computer's Python environment.",
  "Sıfırdan eğitim henüz bu çalıştırıcıda desteklenmiyor. Eğitim Araçları bölümünden MiniMind kaynağını sabit commit ile inceleyip indirebilirsin; MiniMind'in ana akışı yaklaşık 64M parametrelidir.": "From-scratch training is not supported by this runner yet. You can review and download a pinned MiniMind commit from Trainer Catalog; MiniMind's main workflow uses about 64M parameters.",
  "PLAN ÖZETİ": "PLAN SUMMARY",
  "Fine-tuning": "Fine-tuning",
  "Hedef boyut": "Target size",
  "Çalışma alanı": "Workspace",
  "Yerel": "Local",
  "Sıfırdan eğitim, fine-tuning’den çok daha fazla veri ve hesaplama isteyebilir. Donanımına göre uygunluk kontrolü sonraki aşamada eklenecek.": "From-scratch training may require much more data and compute than fine-tuning. Hardware-fit checks are planned for a later step.",
  "Fine-tuning için LoRA gibi parametre-verimli seçenekleri değerlendirebilirsin; gereken bellek ayarlara ve temel modele bağlıdır.": "Consider parameter-efficient methods such as LoRA for fine-tuning; memory needs depend on settings and the base model.",
  "Eğitim planı oluştur": "Create training plan",
  "Taslak plan hazır. Eğitim yalnızca ayrı başlatma düğmesiyle çalışır.": "Draft plan ready. Training only runs when started separately.",
  "LoRA çalışıyor…": "LoRA is running…",
  "Eğitim durduruldu · yeniden başlat": "Training stopped · restart",
  "Yerel LoRA eğitimi başlat": "Start local LoRA training",
  "Eğitimi durdur": "Stop training",
  "Plan taslağı çalıştırılmaz. Yerel eğitim için ayrıca başlatma ve model indirme onayı gerekir.": "The draft plan does not run. Local training requires a separate start action and model-download confirmation.",
  "Hazır eğitim aracı mı arıyorsun?": "Looking for a training tool?",
  "GitHub araç kataloğunu keşfet": "Explore the GitHub trainer catalog",
  "Başlamadan önce Hugging Face model kimliğini ve JSONL veri dosyasını belirt.": "Enter a Hugging Face model ID and choose a JSONL dataset before starting.",
  "\"{model}\" temel model ağırlıkları Hugging Face'ten indirilebilir (birkaç GiB olabilir). Fine-tuning verin yerel kalır. İndirmeyi ve yerel LoRA eğitimini başlatmayı onaylıyor musun?": "Base model weights for \"{model}\" may be downloaded from Hugging Face (possibly several GiB). Your fine-tuning data stays local. Confirm download and start local LoRA training?",
  "Çıktı klasörü: {path}": "Output folder: {path}",
  "Eğitim işlemi {code} koduyla tamamlandı.": "Training process exited with code {code}.",
  "RETRIEVAL-AUGMENTED GENERATION": "RETRIEVAL-AUGMENTED GENERATION",
  "Bilgini modele bağla.": "Connect your knowledge to a model.",
  "RAG, modelin ağırlıklarını eğitmeden seçtiğin belgelerden ilgili parçaları bulup cevaplara kaynak ekler.": "RAG finds relevant passages in your chosen documents and cites them in answers without training model weights.",
  "Yerel bilgi tabanı.": "Local knowledge base.",
  "TXT ve Markdown dosyaları bu bilgisayarda bölümlenir ve saklanır. Bulut sağlayıcısı seçilirse eşleşen bölümler cevap üretmek için gönderilir.": "TXT and Markdown files are chunked and stored on this computer. Matching passages are sent to the provider only when you choose a cloud service.",
  "YEREL ÖNCELİKLİ": "LOCAL-FIRST",
  "Kaynak belgeler": "Source documents",
  "TXT ve Markdown; dosya başına 25 MiB, toplam indeks 100 MiB sınırı.": "TXT and Markdown; 25 MiB per file, 100 MiB total index limit.",
  "Dosya içeriği yerel uygulama verisine yazılır; varsayılan olarak dışarı gönderilmez.": "File contents are stored in local app data and are not sent elsewhere by default.",
  "belge indekslendi": "documents indexed",
  "bölüm": "chunks",
  "Kaldır": "Remove",
  "Kaynaklarına soru sor": "Ask your sources",
  "En iyi eşleşen dört bölüm yanıt bağlamı olarak kullanılır.": "The four best-matching passages are used as answer context.",
  "Sağlayıcı": "Provider",
  "Ollama (yerel)": "Ollama (local)",
  "OpenAI uyumlu API": "OpenAI-compatible API",
  "API adresi": "API endpoint",
  "API anahtarı": "API key",
  "(saklanmaz)": "(not stored)",
  "Soru": "Question",
  "Belgelerindeki ana fikir nedir?": "What is the main idea in your documents?",
  "Kaynaklı yanıt al": "Get a cited answer",
  "Yanıt hazırlanıyor…": "Preparing answer…",
  "YANIT": "ANSWER",
  "Kaynaklar": "Sources",
  "Belge ve model bağlantıları Tauri masaüstü uygulamasında kullanılabilir.": "Document and model connections are available in the Tauri desktop app.",
  "Dosya seçimi için Morkbench masaüstü uygulamasını aç.": "Open the Morkbench desktop app to choose files.",
  "{count} belge yerel bilgi tabanına işlendi.": "{count} documents added to the local knowledge base.",
  "{name} bilgi tabanından kaldırıldı.": "{name} removed from the knowledge base.",
  "Soru ve eşleşen belge parçaları seçtiğin HTTPS sağlayıcısına gönderilecek. Devam edilsin mi?": "Your question and matching document passages will be sent to the selected HTTPS provider. Continue?",
  "OPEN-SOURCE TRAINERS": "OPEN-SOURCE TRAINERS",
  "Araç seç, süreci öğren.": "Choose a tool and learn the workflow.",
  "GitHub projelerini eğitim yöntemine göre keşfet. Kurulum ve çalıştırma öncesi kaynak, sürüm ve gereksinimleri incele.": "Explore GitHub projects by training method. Review the source, revision, and requirements before installing or running anything.",
  "Güvenli indirme:": "Safer downloads:",
  "Morkbench depo lisansını, sabit commit’i, bağımlılık dosyalarını ve kurulum betiklerini incelemene sunar. İndirme açık onay gerektirir; arşiv asla otomatik çalıştırılmaz.": "Morkbench shows repository license, pinned commit, dependency manifests, and install scripts for review. Downloads require explicit confirmation; archives are never run automatically.",
  "Tümü": "All",
  "Sıfırdan eğitim": "From scratch",
  "Kaynak: GitHub": "Source: GitHub",
  "ÖNERİLEN BAŞLANGIÇ": "RECOMMENDED START",
  "GitHub kaynak": "GitHub source",
  "İnceleniyor…": "Reviewing…",
  "Depoyu incele": "Review repository",
  "Akışta kullan": "Use in workflow",
  "SABİT REVİZYON İNCELEMESİ": "PINNED REVISION REVIEW",
  "GitHub’da aç": "Open on GitHub",
  "Açıklama eklenmemiş.": "No description provided.",
  "Belirtilmemiş — kullanmadan önce doğrula": "Not specified — verify before use",
  "Lisans": "License",
  "Yıldız": "Stars",
  "Dal": "Branch",
  "Bağımlılık tanımları": "Dependency manifests",
  "Bulunamadı": "Not found",
  "Kurulum ve çalıştırma dosyaları (yalnızca ad taraması)": "Install and run files (filename scan only)",
  "Sabitlenmiş kaynağı ve lisans durumunu inceledim; ZIP arşivini indirmeyi onaylıyorum.": "I reviewed the pinned source and license; I approve downloading the ZIP archive.",
  "Sabit commit’i ZIP olarak indir": "Download pinned commit as ZIP",
  "Kaynak arşivi indirildi: {path} — otomatik olarak çalıştırılmadı.": "Source archive downloaded: {path} — it was not run automatically.",
  "Kaynak arşivleri indirilebilir; çalıştırma kullanıcı tarafından ayrıca yapılmalıdır.": "Source archives can be downloaded; users must run them separately.",
  "GitHub depo incelemesi Morkbench masaüstü uygulamasında kullanılabilir.": "GitHub repository review is available in the Morkbench desktop app.",
  "LOCAL CAPABILITY CHECK": "LOCAL CAPABILITY CHECK",
  "Bilgisayarın neyi kaldırır?": "What can your computer handle?",
  "İşletim sistemi, işlemci ve bellek bilgilerini yerel olarak tara. Morkbench bulunan donanıma göre olası iş akışlarını açıklar; eğitim garantisi vermez.": "Scan your operating system, CPU, and memory locally. Morkbench suggests possible workflows based on detected hardware; it does not guarantee training compatibility.",
  "Taranıyor…": "Scanning…",
  "Yeniden tara": "Scan again",
  "Donanımı tara": "Scan hardware",
  "Tarama bu bilgisayarda yapılır. Donanım bilgileri bir API’ye gönderilmez.": "The scan runs on this computer. Hardware information is not sent to an API.",
  "Tarama tamamlanamadı.": "Scan failed.",
  "Masaüstü uygulamasını açıp tekrar dene.": "Open the desktop app and try again.",
  "SİSTEM PROFİLİ": "SYSTEM PROFILE",
  "Tespit edilen donanım": "Detected hardware",
  "Henüz tarama yapılmadı": "No scan has run yet",
  "TARAMA TAMAMLANDI": "SCAN COMPLETE",
  "İŞLETİM SİSTEMİ": "OPERATING SYSTEM",
  "CPU İŞ PARÇACIĞI": "CPU THREADS",
  "Mantıksal işlemci sayısı": "Logical processor count",
  "TOPLAM RAM": "TOTAL RAM",
  "Bilinmiyor": "Unknown",
  "Kullanılabilir miktar alınamadı": "Available amount unavailable",
  "kullanılabilir": "available",
  "DESTEKLENEN GPU": "DETECTED GPU",
  "Algılanmadı": "Not detected",
  "GPU BELLEĞİ": "GPU MEMORY",
  "Boş bellek alınamadı": "Free memory unavailable",
  "şu an boş": "currently free",
  "Yerel taramayla başlayalım": "Start with a local scan",
  "Donanım kontrolü, bu bilgisayarda çalışacak model akışlarını seçmene yardımcı olur.": "The hardware check helps you choose model workflows for this computer.",
  "Şimdi tara": "Scan now",
  "İLK DEĞERLENDİRME": "INITIAL ASSESSMENT",
  "Muhtemel kullanım alanları": "Possible use cases",
  "Tarama neleri kontrol eder?": "What does the scan check?",
  "Taramayı çalıştırınca bu bilgisayar için yaklaşık öneriler burada görünecek.": "Run a scan to see approximate recommendations for this computer.",
  "Bulunan GPU, düşük bellekli fine-tuning denemeleri için umut verici. Model, yöntem ve boş VRAM'e göre ayrıca doğrulanmalı.": "The detected GPU may be suitable for low-memory fine-tuning experiments. Check the specific model, method, and free VRAM.",
  "Bulunan GPU, küçük quantized modeller ve sınırlı LoRA denemeleri için değerlendirilebilir. Büyük modelleri sıfırdan eğitmek için yeterli olduğu varsayılmamalı.": "The detected GPU may handle small quantized models and limited LoRA experiments. Do not assume it can train large models from scratch.",
  "GPU belleği sınırlı görünüyor. RAG ve küçük quantized modeller daha uygun ilk denemeler; eğitimden önce çalışma-özel kontrol gerekli.": "GPU memory appears limited. RAG and small quantized models may be better first experiments; check each training setup separately.",
  "CPU ve RAM bilgisi alındı ancak desteklenen GPU bilgisi yok. RAG ve küçük quantized inference değerlendirilebilir; fine-tuning ve eğitim için GPU uygunluğu henüz doğrulanamıyor.": "CPU and RAM were detected, but no supported GPU was found. RAG and small quantized inference may be possible; GPU suitability for fine-tuning is unknown.",
  "RAG": "RAG",
  "Düşük kaynakla denenebilir": "Can be tried with modest resources",
  "Yerel inference": "Local inference",
  "Küçük quantized modeller": "Small quantized models",
  "Bellek bilgisi gerekli": "Memory information needed",
  "Yöntem ve VRAM'e bağlı": "Depends on method and VRAM",
  "GPU uygunluğu bilinmiyor": "GPU suitability unknown",
  "Küçük eğitim örneğiyle başla": "Start with a small training example",
  "CPU ve işletim sistemi": "CPU and operating system",
  "Toplam ve kullanılabilir RAM": "Total and available RAM",
  "GPU adı ve destekleniyorsa VRAM": "GPU name and VRAM, if supported",
  "Model akışlarına dair ihtiyatlı öneri": "Cautious workflow recommendations",
  "Önemli:": "Important:",
  "Parametre sayısı tek başına yeterli değildir. Quantization, batch size, context, veri seti ve eğitim yöntemi belleği ve süreyi değiştirir.": "Parameter count alone is not enough. Quantization, batch size, context, dataset, and training method affect memory and runtime.",
  "GPU adları NVIDIA `nvidia-smi`, Linux `lspci`, Windows WMI veya macOS `system_profiler` üzerinden alınır. VRAM ölçümü her donanımda bulunmayabilir; Apple Silicon belleği sistem RAM’iyle paylaşır.": "GPU names are read through NVIDIA `nvidia-smi`, Linux `lspci`, Windows WMI, or macOS `system_profiler`. VRAM may not be available on all hardware; Apple Silicon shares system memory.",
  "Desteklenmeyen sağlayıcı.": "Unsupported provider.",
  "Bulut sağlayıcısı için API anahtarı gerekli.": "An API key is required for the cloud provider.",
  "Geçerli bir API URL'si gir.": "Enter a valid API URL.",
  "API adresinde kullanıcı bilgisi veya sorgu parametresi kullanma.": "Do not include credentials or query parameters in the API URL.",
  "HTTP yalnızca localhost için kabul edilir; uzak sağlayıcı HTTPS kullanmalı.": "HTTP is allowed only for localhost; remote providers must use HTTPS.",
  "Ollama bağlantısı yalnızca bu bilgisayardaki localhost adresine yapılabilir.": "Ollama connections are allowed only to localhost on this computer.",
};

const turkishTranslations: Record<string, string> = {
  "WORKSPACE": "ÇALIŞMA ALANI",
  "MODEL DEVELOPMENT, MADE APPROACHABLE": "MODEL GELİŞTİRMEYİ KOLAYLAŞTIRIN",
  "TRAINING WORKSPACE": "EĞİTİM ÇALIŞMA ALANI",
  "RETRIEVAL-AUGMENTED GENERATION": "GETİRİMLE ZENGİNLEŞTİRİLMİŞ ÜRETİM",
  "OPEN-SOURCE TRAINERS": "AÇIK KAYNAK EĞİTİM ARAÇLARI",
  "LOCAL CAPABILITY CHECK": "YEREL DONANIM KONTROLÜ",
  "From scratch": "Sıfırdan",
  "Local": "Yerel",
};

const additionalTranslations: Partial<Record<Exclude<Language, "tr" | "en">, Record<string, string>>> = {
  "zh-CN": {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "让模型开发更简单",
    "Kendi modelini": "开始了解", "anlamaya başla.": "你自己的模型。",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "训练本地模型、使用自己的数据进行微调，或从文档中获取带来源的回答。Morkbench 将复杂步骤变成清晰的工作流。",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "支持 TXT/Markdown RAG 和 LoRA 微调；需要安装 Python 机器学习依赖。",
    "Fikirden çalışan": "从想法到可运行的", "model akışına.": "模型工作流。",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "选择你的目标，Morkbench 会展示所需步骤和资源。",
    "YOLLAR": "开始方式", "03 seçenek": "03 个选项",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "探索小型模型如何学习。",
    "Boyutunu seç": "选择模型大小", "LoRA veya fine-tuning ile davranışını değiştir.": "使用 LoRA 或微调来改变模型行为。",
    "RAG ile kendi kaynaklarından cevap al.": "使用 RAG 从自己的资料中获取答案。",
    "ARAÇ KATALOĞU": "训练工具目录", "Öğrenerek inşa et": "边学边构建",
    "GitHub’dan gelen açık eğitim örneği": "来自 GitHub 的开源训练示例", "ÖNE ÇIKAN": "推荐",
    "Eğitim araçlarını aç": "打开训练工具目录",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "提供从头训练小型 LLM、SFT 到 LoRA 的示例流程。",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "为兼容的开放模型提供 LoRA 等参数高效微调方法。",
    "Genel Bakış": "概览", "Donanım Taraması": "硬件检测", "Model Eğitimi": "模型训练", "Bilgi Tabanı": "知识库", "Eğitim Araçları": "训练工具",
    "Çalışma Alanı": "工作区", "Yerel-öncelikli": "本地优先", "Yardım": "帮助", "Uygulama dili": "应用语言",
    "Bilgisayar bağlantısı": "计算机状态", "Donanım denetimi bekliyor": "等待硬件检测", "Yerel çalışma alanı": "本地工作区",
    "Ücretsiz · Kişisel": "免费 · 个人", "Yeni eğitim planı": "新建训练计划", "Yerel akışlar bağlandı.": "本地工作流已连接。",
    "ÖNİZLEME": "预览", "BAŞLAMAK İÇİN": "开始使用", "Nasıl başlamak istersin?": "你想如何开始？",
    "Sıfırdan eğit": "从头开始训练", "Modeli uyarla": "微调模型", "Belgelerini bağla": "连接文档",
    "Tüm araçlar": "所有工具", "Eğitim akışını kur": "设置训练流程", "Eğitim akışını kur.": "设置训练流程",
    "Yöntem": "方法", "Model": "模型", "Veri ve donanım": "数据与硬件", "Gözden geçir": "检查",
    "Ne yapmak istiyorsun?": "你想做什么？", "Model boyutunu seç": "选择模型大小", "Hazır model boyutu": "预设模型大小",
    "Özel boyut…": "自定义大小…", "Boyut aralığı": "大小范围", "Kendi parametre boyutun (B)": "自定义参数规模（B）",
    "Geçersiz değer": "无效值", "Nerede çalışsın?": "在哪里运行？", "Bu bilgisayarda": "在此电脑上",
    "Yerel donanımını kullan": "使用本地硬件", "Bulut API": "云端 API", "Fine-tuning girdileri": "微调输入",
    "Hugging Face model kimliği": "Hugging Face 模型 ID", "JSONL eğitim dosyası": "JSONL 训练文件",
    "Dosya seç": "选择文件", "PLAN ÖZETİ": "计划摘要", "Hedef boyut": "目标规模",
    "Eğitim planı oluştur": "创建训练计划", "Eğitimi durdur": "停止训练",
    "Bilgini modele bağla.": "将知识连接到模型。", "Kaynak belgeler": "来源文档",
    "Kaynaklarına soru sor": "向你的资料提问", "Sağlayıcı": "服务提供方", "API adresi": "API 地址",
    "API anahtarı": "API 密钥", "Soru": "问题", "Kaynaklı yanıt al": "获取带引用的回答",
    "Yanıt hazırlanıyor…": "正在生成回答…", "Kaynaklar": "来源", "Kaldır": "移除",
    "Araç seç, süreci öğren.": "选择工具，了解流程。", "Güvenli indirme:": "安全下载：",
    "Depoyu incele": "检查仓库", "İnceleniyor…": "正在检查…", "Akışta kullan": "用于工作流",
    "Sabit commit’i ZIP olarak indir": "下载固定版本 ZIP", "GitHub’da aç": "在 GitHub 上打开",
    "Bilgisayarın neyi kaldırır?": "你的电脑可以运行什么？", "Donanımı tara": "扫描硬件",
    "Yeniden tara": "重新扫描", "Taranıyor…": "正在扫描…", "Şimdi tara": "立即扫描",
    "Tespit edilen donanım": "检测到的硬件", "Henüz tarama yapılmadı": "尚未扫描",
    "Muhtemel kullanım alanları": "可能的使用场景", "Önemli:": "重要：",
    "Özel boyut": "自定义大小", "Yıldız": "星标", "Lisans": "许可证", "Dal": "分支",
    "Açıklama eklenmemiş.": "未提供说明。", "Bulunamadı": "未找到",
  },
  "zh-TW": {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "讓模型開發更簡單",
    "Kendi modelini": "開始了解", "anlamaya başla.": "你自己的模型。",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "訓練本機模型、使用自己的資料微調，或從文件取得附來源的回答。Morkbench 將複雜步驟轉化為清楚的工作流程。",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "支援 TXT/Markdown RAG 與 LoRA 微調；需要安裝 Python 機器學習相依套件。",
    "Fikirden çalışan": "從想法到可執行的", "model akışına.": "模型工作流程。",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "選擇你的目標，Morkbench 會顯示所需步驟與資源。",
    "YOLLAR": "開始方式", "03 seçenek": "03 個選項",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "探索小型模型如何學習。",
    "Boyutunu seç": "選擇模型大小", "LoRA veya fine-tuning ile davranışını değiştir.": "使用 LoRA 或微調來改變模型行為。",
    "RAG ile kendi kaynaklarından cevap al.": "使用 RAG 從自己的資料取得回答。",
    "ARAÇ KATALOĞU": "訓練工具目錄", "Öğrenerek inşa et": "邊學邊打造",
    "GitHub’dan gelen açık eğitim örneği": "來自 GitHub 的開源訓練範例", "ÖNE ÇIKAN": "推薦",
    "Eğitim araçlarını aç": "開啟訓練工具目錄",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "提供從頭訓練小型 LLM、SFT 到 LoRA 的範例流程。",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "為相容的開放模型提供 LoRA 等參數高效微調方法。",
    "Genel Bakış": "總覽", "Donanım Taraması": "硬體掃描", "Model Eğitimi": "模型訓練", "Bilgi Tabanı": "知識庫", "Eğitim Araçları": "訓練工具",
    "Çalışma Alanı": "工作區", "Yerel-öncelikli": "本機優先", "Yardım": "說明", "Uygulama dili": "應用程式語言",
    "Bilgisayar bağlantısı": "電腦狀態", "Donanım denetimi bekliyor": "等待硬體掃描", "Yerel çalışma alanı": "本機工作區",
    "Ücretsiz · Kişisel": "免費 · 個人", "Yeni eğitim planı": "新增訓練計畫", "Yerel akışlar bağlandı.": "本機工作流程已連線。",
    "ÖNİZLEME": "預覽", "BAŞLAMAK İÇİN": "開始使用", "Nasıl başlamak istersin?": "你想如何開始？",
    "Sıfırdan eğit": "從頭開始訓練", "Modeli uyarla": "微調模型", "Belgelerini bağla": "連結文件",
    "Tüm araçlar": "所有工具", "Eğitim akışını kur": "設定訓練流程", "Eğitim akışını kur.": "設定訓練流程",
    "Yöntem": "方法", "Model": "模型", "Veri ve donanım": "資料與硬體", "Gözden geçir": "檢視",
    "Ne yapmak istiyorsun?": "你想做什麼？", "Model boyutunu seç": "選擇模型大小", "Hazır model boyutu": "預設模型大小",
    "Özel boyut…": "自訂大小…", "Boyut aralığı": "大小範圍", "Kendi parametre boyutun (B)": "自訂參數規模（B）",
    "Geçersiz değer": "無效值", "Nerede çalışsın?": "要在哪裡執行？", "Bu bilgisayarda": "在這台電腦上",
    "Yerel donanımını kullan": "使用本機硬體", "Bulut API": "雲端 API", "Fine-tuning girdileri": "微調輸入",
    "Hugging Face model kimliği": "Hugging Face 模型 ID", "JSONL eğitim dosyası": "JSONL 訓練檔案",
    "Dosya seç": "選擇檔案", "PLAN ÖZETİ": "計畫摘要", "Hedef boyut": "目標規模",
    "Eğitim planı oluştur": "建立訓練計畫", "Eğitimi durdur": "停止訓練",
    "Bilgini modele bağla.": "將知識連結到模型。", "Kaynak belgeler": "來源文件",
    "Kaynaklarına soru sor": "向你的資料提問", "Sağlayıcı": "服務提供者", "API adresi": "API 位址",
    "API anahtarı": "API 金鑰", "Soru": "問題", "Kaynaklı yanıt al": "取得附來源的回答",
    "Yanıt hazırlanıyor…": "正在產生回答…", "Kaynaklar": "來源", "Kaldır": "移除",
    "Araç seç, süreci öğren.": "選擇工具，了解流程。", "Güvenli indirme:": "安全下載：",
    "Depoyu incele": "檢查儲存庫", "İnceleniyor…": "正在檢查…", "Akışta kullan": "用於工作流程",
    "Sabit commit’i ZIP olarak indir": "下載固定版本 ZIP", "GitHub’da aç": "在 GitHub 上開啟",
    "Bilgisayarın neyi kaldırır?": "你的電腦可以執行什麼？", "Donanımı tara": "掃描硬體",
    "Yeniden tara": "重新掃描", "Taranıyor…": "正在掃描…", "Şimdi tara": "立即掃描",
    "Tespit edilen donanım": "偵測到的硬體", "Henüz tarama yapılmadı": "尚未掃描",
    "Muhtemel kullanım alanları": "可能的使用情境", "Önemli:": "重要：",
    "Yıldız": "星號", "Lisans": "授權", "Dal": "分支", "Açıklama eklenmemiş.": "未提供說明。",
    "Bulunamadı": "找不到",
  },
  ja: {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "モデル開発をもっと身近に",
    "Kendi modelini": "自分のモデルを", "anlamaya başla.": "理解するところから始めよう。",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "ローカルモデルの学習やデータへの適応、ドキュメントに基づく回答ができます。Morkbench は複雑な手順をわかりやすいワークフローにします。",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "TXT/Markdown の RAG と LoRA ファインチューニングに対応。Python の機械学習パッケージが必要です。",
    "Fikirden çalışan": "アイデアから動く", "model akışına.": "モデルのワークフローへ。",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "目的を選ぶと、必要な手順とリソースを Morkbench が表示します。",
    "YOLLAR": "ワークフロー", "03 seçenek": "03 個の選択肢",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "小さなモデルが学習する仕組みを試す。",
    "Boyutunu seç": "サイズを選択", "LoRA veya fine-tuning ile davranışını değiştir.": "LoRA やファインチューニングで動作を調整する。",
    "RAG ile kendi kaynaklarından cevap al.": "RAG で自分の資料に基づく回答を得る。",
    "ARAÇ KATALOĞU": "ツールカタログ", "Öğrenerek inşa et": "学びながら作る",
    "GitHub’dan gelen açık eğitim örneği": "GitHub のオープンな学習サンプル", "ÖNE ÇIKAN": "おすすめ",
    "Eğitim araçlarını aç": "学習ツールを開く",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "小型 LLM の事前学習から SFT、LoRA までのサンプルワークフロー。",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "対応するオープンモデル向けの LoRA などの効率的な微調整手法。",
    "Genel Bakış": "概要", "Donanım Taraması": "ハードウェア診断", "Model Eğitimi": "モデル学習", "Bilgi Tabanı": "ナレッジベース", "Eğitim Araçları": "学習ツール",
    "Çalışma Alanı": "ワークスペース", "Yerel-öncelikli": "ローカル優先", "Yardım": "ヘルプ", "Uygulama dili": "アプリの言語",
    "Bilgisayar bağlantısı": "コンピューターの状態", "Donanım denetimi bekliyor": "ハードウェア診断待ち", "Yerel çalışma alanı": "ローカルワークスペース",
    "Ücretsiz · Kişisel": "無料 · 個人用", "Yeni eğitim planı": "新しい学習プラン", "Yerel akışlar bağlandı.": "ローカル機能が接続されています。",
    "ÖNİZLEME": "プレビュー", "BAŞLAMAK İÇİN": "はじめに", "Nasıl başlamak istersin?": "どのように始めますか？",
    "Sıfırdan eğit": "ゼロから学習", "Modeli uyarla": "モデルを調整", "Belgelerini bağla": "ドキュメントを接続",
    "Tüm araçlar": "すべてのツール", "Eğitim akışını kur": "学習フローを設定", "Eğitim akışını kur.": "学習フローを設定",
    "Yöntem": "方式", "Model": "モデル", "Veri ve donanım": "データとハードウェア", "Gözden geçir": "確認",
    "Ne yapmak istiyorsun?": "何をしますか？", "Model boyutunu seç": "モデルサイズを選択", "Hazır model boyutu": "プリセットサイズ",
    "Özel boyut…": "カスタムサイズ…", "Boyut aralığı": "サイズ範囲", "Kendi parametre boyutun (B)": "カスタムパラメーター数（B）",
    "Geçersiz değer": "無効な値", "Nerede çalışsın?": "実行場所", "Bu bilgisayarda": "このコンピューター",
    "Yerel donanımını kullan": "ローカルハードウェアを使用", "Bulut API": "クラウド API", "Fine-tuning girdileri": "ファインチューニング入力",
    "Hugging Face model kimliği": "Hugging Face モデル ID", "JSONL eğitim dosyası": "JSONL 学習ファイル",
    "Dosya seç": "ファイルを選択", "PLAN ÖZETİ": "プラン概要", "Hedef boyut": "目標サイズ",
    "Eğitim planı oluştur": "学習プランを作成", "Eğitimi durdur": "学習を停止",
    "Bilgini modele bağla.": "知識をモデルにつなげる。", "Kaynak belgeler": "ソースドキュメント",
    "Kaynaklarına soru sor": "ドキュメントに質問", "Sağlayıcı": "プロバイダー", "API adresi": "API エンドポイント",
    "API anahtarı": "API キー", "Soru": "質問", "Kaynaklı yanıt al": "出典付きの回答を取得",
    "Yanıt hazırlanıyor…": "回答を生成中…", "Kaynaklar": "出典", "Kaldır": "削除",
    "Araç seç, süreci öğren.": "ツールを選んで使い方を学ぶ。", "Güvenli indirme:": "安全なダウンロード：",
    "Depoyu incele": "リポジトリを確認", "İnceleniyor…": "確認中…", "Akışta kullan": "ワークフローで使用",
    "Sabit commit’i ZIP olarak indir": "固定コミットを ZIP でダウンロード", "GitHub’da aç": "GitHub で開く",
    "Bilgisayarın neyi kaldırır?": "このコンピューターでできること", "Donanımı tara": "ハードウェアをスキャン",
    "Yeniden tara": "再スキャン", "Taranıyor…": "スキャン中…", "Şimdi tara": "今すぐスキャン",
    "Tespit edilen donanım": "検出されたハードウェア", "Henüz tarama yapılmadı": "まだスキャンされていません",
    "Muhtemel kullanım alanları": "想定される用途", "Önemli:": "重要：",
    "Yıldız": "スター", "Lisans": "ライセンス", "Dal": "ブランチ", "Açıklama eklenmemiş.": "説明はありません。",
    "Bulunamadı": "見つかりません",
  },
  ko: {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "모델 개발을 더 쉽게",
    "Kendi modelini": "나만의 모델을", "anlamaya başla.": "이해하는 것부터 시작하세요.",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "로컬 모델을 학습하고 데이터에 맞게 조정하거나 문서에 근거한 답변을 받아보세요. Morkbench가 복잡한 단계를 이해하기 쉬운 워크플로로 바꿉니다.",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "TXT/Markdown RAG와 LoRA 미세 조정을 지원합니다. Python 머신러닝 패키지가 필요합니다.",
    "Fikirden çalışan": "아이디어에서 실행 가능한", "model akışına.": "모델 워크플로까지.",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "목표를 선택하면 필요한 단계와 리소스를 Morkbench가 안내합니다.",
    "YOLLAR": "시작 경로", "03 seçenek": "옵션 3개",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "작은 모델의 학습 방식을 살펴보세요.",
    "Boyutunu seç": "크기 선택", "LoRA veya fine-tuning ile davranışını değiştir.": "LoRA 또는 미세 조정으로 모델 동작을 바꾸세요.",
    "RAG ile kendi kaynaklarından cevap al.": "RAG로 내 자료에 기반한 답변을 받으세요.",
    "ARAÇ KATALOĞU": "학습 도구 카탈로그", "Öğrenerek inşa et": "배우며 만들기",
    "GitHub’dan gelen açık eğitim örneği": "GitHub의 오픈 학습 예제", "ÖNE ÇIKAN": "추천",
    "Eğitim araçlarını aç": "학습 도구 열기",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "소형 LLM의 처음부터 학습, SFT, LoRA 예제 워크플로를 제공합니다.",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "호환되는 오픈 모델을 위한 LoRA 등 매개변수 효율적 미세 조정 방법입니다.",
    "Genel Bakış": "개요", "Donanım Taraması": "하드웨어 검사", "Model Eğitimi": "모델 학습", "Bilgi Tabanı": "지식 베이스", "Eğitim Araçları": "학습 도구",
    "Çalışma Alanı": "작업 공간", "Yerel-öncelikli": "로컬 우선", "Yardım": "도움말", "Uygulama dili": "앱 언어",
    "Bilgisayar bağlantısı": "컴퓨터 상태", "Donanım denetimi bekliyor": "하드웨어 검사 대기 중", "Yerel çalışma alanı": "로컬 작업 공간",
    "Ücretsiz · Kişisel": "무료 · 개인용", "Yeni eğitim planı": "새 학습 계획", "Yerel akışlar bağlandı.": "로컬 워크플로가 연결되었습니다.",
    "ÖNİZLEME": "미리보기", "BAŞLAMAK İÇİN": "시작하기", "Nasıl başlamak istersin?": "어떻게 시작할까요?",
    "Sıfırdan eğit": "처음부터 학습", "Modeli uyarla": "모델 미세 조정", "Belgelerini bağla": "문서 연결",
    "Tüm araçlar": "모든 도구", "Eğitim akışını kur": "학습 워크플로 설정", "Eğitim akışını kur.": "학습 워크플로 설정",
    "Yöntem": "방법", "Model": "모델", "Veri ve donanım": "데이터 및 하드웨어", "Gözden geçir": "검토",
    "Ne yapmak istiyorsun?": "무엇을 하시겠어요?", "Model boyutunu seç": "모델 크기 선택", "Hazır model boyutu": "사전 설정 크기",
    "Özel boyut…": "사용자 지정 크기…", "Boyut aralığı": "크기 범위", "Kendi parametre boyutun (B)": "사용자 지정 매개변수 크기(B)",
    "Geçersiz değer": "잘못된 값", "Nerede çalışsın?": "실행 위치", "Bu bilgisayarda": "이 컴퓨터에서",
    "Yerel donanımını kullan": "로컬 하드웨어 사용", "Bulut API": "클라우드 API", "Fine-tuning girdileri": "미세 조정 입력",
    "Hugging Face model kimliği": "Hugging Face 모델 ID", "JSONL eğitim dosyası": "JSONL 학습 파일",
    "Dosya seç": "파일 선택", "PLAN ÖZETİ": "계획 요약", "Hedef boyut": "목표 크기",
    "Eğitim planı oluştur": "학습 계획 만들기", "Eğitimi durdur": "학습 중지",
    "Bilgini modele bağla.": "지식을 모델에 연결하세요.", "Kaynak belgeler": "소스 문서",
    "Kaynaklarına soru sor": "문서에 질문하기", "Sağlayıcı": "제공자", "API adresi": "API 주소",
    "API anahtarı": "API 키", "Soru": "질문", "Kaynaklı yanıt al": "출처가 포함된 답변 받기",
    "Yanıt hazırlanıyor…": "답변 생성 중…", "Kaynaklar": "출처", "Kaldır": "삭제",
    "Araç seç, süreci öğren.": "도구를 선택하고 과정을 알아보세요.", "Güvenli indirme:": "안전한 다운로드:",
    "Depoyu incele": "저장소 검토", "İnceleniyor…": "검토 중…", "Akışta kullan": "워크플로에서 사용",
    "Sabit commit’i ZIP olarak indir": "고정 커밋 ZIP 다운로드", "GitHub’da aç": "GitHub에서 열기",
    "Bilgisayarın neyi kaldırır?": "이 컴퓨터에서 실행할 수 있는 작업", "Donanımı tara": "하드웨어 검사",
    "Yeniden tara": "다시 검사", "Taranıyor…": "검사 중…", "Şimdi tara": "지금 검사",
    "Tespit edilen donanım": "감지된 하드웨어", "Henüz tarama yapılmadı": "아직 검사하지 않았습니다",
    "Muhtemel kullanım alanları": "예상 사용 사례", "Önemli:": "중요:",
    "Yıldız": "별", "Lisans": "라이선스", "Dal": "브랜치", "Açıklama eklenmemiş.": "설명이 없습니다.",
    "Bulunamadı": "찾을 수 없음",
  },
  es: {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "Desarrollo de modelos al alcance",
    "Kendi modelini": "Empieza a entender", "anlamaya başla.": "tu propio modelo.",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "Entrena modelos locales, adáptalos a tus datos o genera respuestas basadas en tus documentos. Morkbench convierte los pasos complejos en un flujo claro.",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "RAG con TXT/Markdown y ajuste fino con LoRA; se requieren dependencias de ML para Python.",
    "Fikirden çalışan": "De una idea a un flujo", "model akışına.": "de modelo funcional.",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "Elige tu objetivo y Morkbench te mostrará los pasos y recursos necesarios.",
    "YOLLAR": "RUTAS", "03 seçenek": "03 opciones",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "Descubre cómo aprende un modelo pequeño.",
    "Boyutunu seç": "Elige el tamaño", "LoRA veya fine-tuning ile davranışını değiştir.": "Cambia su comportamiento con LoRA o ajuste fino.",
    "RAG ile kendi kaynaklarından cevap al.": "Obtén respuestas de tus fuentes con RAG.",
    "ARAÇ KATALOĞU": "CATÁLOGO DE HERRAMIENTAS", "Öğrenerek inşa et": "Construye mientras aprendes",
    "GitHub’dan gelen açık eğitim örneği": "Ejemplo de entrenamiento abierto de GitHub", "ÖNE ÇIKAN": "DESTACADO",
    "Eğitim araçlarını aç": "Abrir herramientas de entrenamiento",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "Flujos de ejemplo para entrenar un LLM pequeño desde cero, con SFT y LoRA.",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "LoRA y otros métodos de ajuste fino eficientes para modelos abiertos compatibles.",
    "Genel Bakış": "Resumen", "Donanım Taraması": "Análisis de hardware", "Model Eğitimi": "Entrenamiento de modelos", "Bilgi Tabanı": "Base de conocimiento", "Eğitim Araçları": "Herramientas de entrenamiento",
    "Çalışma Alanı": "Espacio de trabajo", "Yerel-öncelikli": "Prioridad local", "Yardım": "Ayuda", "Uygulama dili": "Idioma de la aplicación",
    "Bilgisayar bağlantısı": "Estado del equipo", "Donanım denetimi bekliyor": "Análisis de hardware pendiente", "Yerel çalışma alanı": "Espacio local",
    "Ücretsiz · Kişisel": "Gratis · Personal", "Yeni eğitim planı": "Nuevo plan de entrenamiento", "Yerel akışlar bağlandı.": "Los flujos locales están conectados.",
    "ÖNİZLEME": "VISTA PREVIA", "BAŞLAMAK İÇİN": "PARA EMPEZAR", "Nasıl başlamak istersin?": "¿Cómo quieres empezar?",
    "Sıfırdan eğit": "Entrenar desde cero", "Modeli uyarla": "Adaptar un modelo", "Belgelerini bağla": "Conectar documentos",
    "Tüm araçlar": "Todas las herramientas", "Eğitim akışını kur": "Configurar flujo de entrenamiento", "Eğitim akışını kur.": "Configura el flujo de entrenamiento.",
    "Yöntem": "Método", "Model": "Modelo", "Veri ve donanım": "Datos y hardware", "Gözden geçir": "Revisar",
    "Ne yapmak istiyorsun?": "¿Qué quieres hacer?", "Model boyutunu seç": "Elige el tamaño del modelo", "Hazır model boyutu": "Tamaño predefinido",
    "Özel boyut…": "Tamaño personalizado…", "Boyut aralığı": "Rango de tamaño", "Kendi parametre boyutun (B)": "Tamaño personalizado en parámetros (B)",
    "Geçersiz değer": "Valor no válido", "Nerede çalışsın?": "¿Dónde se ejecutará?", "Bu bilgisayarda": "En este equipo",
    "Yerel donanımını kullan": "Usar hardware local", "Bulut API": "API en la nube", "Fine-tuning girdileri": "Datos de ajuste fino",
    "Hugging Face model kimliği": "ID del modelo de Hugging Face", "JSONL eğitim dosyası": "Archivo de entrenamiento JSONL",
    "Dosya seç": "Elegir archivo", "PLAN ÖZETİ": "RESUMEN DEL PLAN", "Hedef boyut": "Tamaño objetivo",
    "Eğitim planı oluştur": "Crear plan de entrenamiento", "Eğitimi durdur": "Detener entrenamiento",
    "Bilgini modele bağla.": "Conecta tus conocimientos a un modelo.", "Kaynak belgeler": "Documentos fuente",
    "Kaynaklarına soru sor": "Pregunta a tus fuentes", "Sağlayıcı": "Proveedor", "API adresi": "Dirección de la API",
    "API anahtarı": "Clave de API", "Soru": "Pregunta", "Kaynaklı yanıt al": "Obtener respuesta con fuentes",
    "Yanıt hazırlanıyor…": "Preparando respuesta…", "Kaynaklar": "Fuentes", "Kaldır": "Quitar",
    "Araç seç, süreci öğren.": "Elige una herramienta y aprende el proceso.", "Güvenli indirme:": "Descarga segura:",
    "Depoyu incele": "Revisar repositorio", "İnceleniyor…": "Revisando…", "Akışta kullan": "Usar en el flujo",
    "Sabit commit’i ZIP olarak indir": "Descargar el commit fijado en ZIP", "GitHub’da aç": "Abrir en GitHub",
    "Bilgisayarın neyi kaldırır?": "¿Qué puede ejecutar tu equipo?", "Donanımı tara": "Analizar hardware",
    "Yeniden tara": "Volver a analizar", "Taranıyor…": "Analizando…", "Şimdi tara": "Analizar ahora",
    "Tespit edilen donanım": "Hardware detectado", "Henüz tarama yapılmadı": "Aún no se ha analizado",
    "Muhtemel kullanım alanları": "Posibles usos", "Önemli:": "Importante:",
    "Yıldız": "Estrellas", "Lisans": "Licencia", "Dal": "Rama", "Açıklama eklenmemiş.": "Sin descripción.",
    "Bulunamadı": "No encontrado",
  },
  de: {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "Modellentwicklung leicht gemacht",
    "Kendi modelini": "Beginne, dein eigenes", "anlamaya başla.": "Modell zu verstehen.",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "Trainiere lokale Modelle, passe sie an deine Daten an oder erhalte Antworten aus deinen Dokumenten. Morkbench macht komplexe Schritte zu einem verständlichen Ablauf.",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "TXT/Markdown-RAG und LoRA-Fine-Tuning; Python-ML-Abhängigkeiten werden benötigt.",
    "Fikirden çalışan": "Von der Idee zum funktionierenden", "model akışına.": "Modellablauf.",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "Wähle dein Ziel; Morkbench zeigt dir die nötigen Schritte und Ressourcen.",
    "YOLLAR": "WEGE", "03 seçenek": "03 Optionen",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "Entdecke, wie ein kleines Modell lernt.",
    "Boyutunu seç": "Größe auswählen", "LoRA veya fine-tuning ile davranışını değiştir.": "Verhalten mit LoRA oder Fine-Tuning anpassen.",
    "RAG ile kendi kaynaklarından cevap al.": "Mit RAG Antworten aus deinen Quellen erhalten.",
    "ARAÇ KATALOĞU": "WERKZEUGKATALOG", "Öğrenerek inşa et": "Beim Lernen entwickeln",
    "GitHub’dan gelen açık eğitim örneği": "Offenes Trainingsbeispiel von GitHub", "ÖNE ÇIKAN": "EMPFOHLEN",
    "Eğitim araçlarını aç": "Trainingswerkzeuge öffnen",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "Beispielabläufe für das Training kleiner LLMs von Grund auf, mit SFT und LoRA.",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "LoRA und weitere effiziente Fine-Tuning-Methoden für kompatible offene Modelle.",
    "Genel Bakış": "Übersicht", "Donanım Taraması": "Hardware prüfen", "Model Eğitimi": "Modelltraining", "Bilgi Tabanı": "Wissensdatenbank", "Eğitim Araçları": "Trainingswerkzeuge",
    "Çalışma Alanı": "Arbeitsbereich", "Yerel-öncelikli": "Lokal zuerst", "Yardım": "Hilfe", "Uygulama dili": "App-Sprache",
    "Bilgisayar bağlantısı": "Computerstatus", "Donanım denetimi bekliyor": "Hardwareprüfung ausstehend", "Yerel çalışma alanı": "Lokaler Arbeitsbereich",
    "Ücretsiz · Kişisel": "Kostenlos · Privat", "Yeni eğitim planı": "Neuer Trainingsplan", "Yerel akışlar bağlandı.": "Lokale Abläufe sind verbunden.",
    "ÖNİZLEME": "VORSCHAU", "BAŞLAMAK İÇİN": "ERSTE SCHRITTE", "Nasıl başlamak istersin?": "Wie möchtest du beginnen?",
    "Sıfırdan eğit": "Von Grund auf trainieren", "Modeli uyarla": "Modell anpassen", "Belgelerini bağla": "Dokumente verbinden",
    "Tüm araçlar": "Alle Werkzeuge", "Eğitim akışını kur": "Trainingsablauf einrichten", "Eğitim akışını kur.": "Trainingsablauf einrichten.",
    "Yöntem": "Methode", "Model": "Modell", "Veri ve donanım": "Daten und Hardware", "Gözden geçir": "Überprüfen",
    "Ne yapmak istiyorsun?": "Was möchtest du tun?", "Model boyutunu seç": "Modellgröße auswählen", "Hazır model boyutu": "Voreingestellte Modellgröße",
    "Özel boyut…": "Benutzerdefinierte Größe…", "Boyut aralığı": "Größenbereich", "Kendi parametre boyutun (B)": "Eigene Parametergröße (B)",
    "Geçersiz değer": "Ungültiger Wert", "Nerede çalışsın?": "Wo soll es ausgeführt werden?", "Bu bilgisayarda": "Auf diesem Computer",
    "Yerel donanımını kullan": "Lokale Hardware verwenden", "Bulut API": "Cloud-API", "Fine-tuning girdileri": "Fine-Tuning-Eingaben",
    "Hugging Face model kimliği": "Hugging-Face-Modell-ID", "JSONL eğitim dosyası": "JSONL-Trainingsdatei",
    "Dosya seç": "Datei auswählen", "PLAN ÖZETİ": "PLANÜBERSICHT", "Hedef boyut": "Zielgröße",
    "Eğitim planı oluştur": "Trainingsplan erstellen", "Eğitimi durdur": "Training stoppen",
    "Bilgini modele bağla.": "Verbinde dein Wissen mit einem Modell.", "Kaynak belgeler": "Quelldokumente",
    "Kaynaklarına soru sor": "Stelle deinen Quellen Fragen", "Sağlayıcı": "Anbieter", "API adresi": "API-Adresse",
    "API anahtarı": "API-Schlüssel", "Soru": "Frage", "Kaynaklı yanıt al": "Antwort mit Quellen erhalten",
    "Yanıt hazırlanıyor…": "Antwort wird erstellt…", "Kaynaklar": "Quellen", "Kaldır": "Entfernen",
    "Araç seç, süreci öğren.": "Werkzeug auswählen und Ablauf kennenlernen.", "Güvenli indirme:": "Sicherer Download:",
    "Depoyu incele": "Repository prüfen", "İnceleniyor…": "Wird geprüft…", "Akışta kullan": "Im Ablauf verwenden",
    "Sabit commit’i ZIP olarak indir": "Fixierten Commit als ZIP herunterladen", "GitHub’da aç": "Auf GitHub öffnen",
    "Bilgisayarın neyi kaldırır?": "Was schafft dein Computer?", "Donanımı tara": "Hardware prüfen",
    "Yeniden tara": "Erneut prüfen", "Taranıyor…": "Wird geprüft…", "Şimdi tara": "Jetzt prüfen",
    "Tespit edilen donanım": "Erkannte Hardware", "Henüz tarama yapılmadı": "Noch keine Prüfung durchgeführt",
    "Muhtemel kullanım alanları": "Mögliche Einsatzbereiche", "Önemli:": "Wichtig:",
    "Yıldız": "Sterne", "Lisans": "Lizenz", "Dal": "Branch", "Açıklama eklenmemiş.": "Keine Beschreibung vorhanden.",
    "Bulunamadı": "Nicht gefunden",
  },
  fr: {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "Le développement de modèles devient accessible",
    "Kendi modelini": "Commencez à comprendre", "anlamaya başla.": "votre propre modèle.",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "Entraînez des modèles locaux, adaptez-les à vos données ou obtenez des réponses fondées sur vos documents. Morkbench transforme les étapes complexes en un flux clair.",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "RAG avec TXT/Markdown et fine-tuning LoRA ; les dépendances Python de ML sont requises.",
    "Fikirden çalışan": "De l’idée au flux", "model akışına.": "de modèle fonctionnel.",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "Choisissez votre objectif ; Morkbench vous présente les étapes et ressources nécessaires.",
    "YOLLAR": "PARCOURS", "03 seçenek": "03 options",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "Découvrez comment un petit modèle apprend.",
    "Boyutunu seç": "Choisir la taille", "LoRA veya fine-tuning ile davranışını değiştir.": "Modifiez son comportement avec LoRA ou le fine-tuning.",
    "RAG ile kendi kaynaklarından cevap al.": "Obtenez des réponses de vos sources avec RAG.",
    "ARAÇ KATALOĞU": "CATALOGUE D’OUTILS", "Öğrenerek inşa et": "Construire en apprenant",
    "GitHub’dan gelen açık eğitim örneği": "Exemple d’entraînement libre de GitHub", "ÖNE ÇIKAN": "À LA UNE",
    "Eğitim araçlarını aç": "Ouvrir les outils d’entraînement",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "Exemples de flux pour entraîner un petit LLM de zéro, avec SFT et LoRA.",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "LoRA et autres méthodes efficaces de fine-tuning pour les modèles ouverts compatibles.",
    "Genel Bakış": "Vue d’ensemble", "Donanım Taraması": "Analyse du matériel", "Model Eğitimi": "Entraînement de modèles", "Bilgi Tabanı": "Base de connaissances", "Eğitim Araçları": "Outils d’entraînement",
    "Çalışma Alanı": "Espace de travail", "Yerel-öncelikli": "Priorité au local", "Yardım": "Aide", "Uygulama dili": "Langue de l’application",
    "Bilgisayar bağlantısı": "État de l’ordinateur", "Donanım denetimi bekliyor": "Analyse matérielle en attente", "Yerel çalışma alanı": "Espace local",
    "Ücretsiz · Kişisel": "Gratuit · Personnel", "Yeni eğitim planı": "Nouveau plan d’entraînement", "Yerel akışlar bağlandı.": "Les flux locaux sont connectés.",
    "ÖNİZLEME": "APERÇU", "BAŞLAMAK İÇİN": "POUR COMMENCER", "Nasıl başlamak istersin?": "Comment souhaitez-vous commencer ?",
    "Sıfırdan eğit": "Entraîner depuis zéro", "Modeli uyarla": "Adapter un modèle", "Belgelerini bağla": "Connecter des documents",
    "Tüm araçlar": "Tous les outils", "Eğitim akışını kur": "Configurer le flux d’entraînement", "Eğitim akışını kur.": "Configurer le flux d’entraînement.",
    "Yöntem": "Méthode", "Model": "Modèle", "Veri ve donanım": "Données et matériel", "Gözden geçir": "Vérifier",
    "Ne yapmak istiyorsun?": "Que souhaitez-vous faire ?", "Model boyutunu seç": "Choisir la taille du modèle", "Hazır model boyutu": "Taille prédéfinie",
    "Özel boyut…": "Taille personnalisée…", "Boyut aralığı": "Plage de tailles", "Kendi parametre boyutun (B)": "Taille personnalisée en paramètres (B)",
    "Geçersiz değer": "Valeur invalide", "Nerede çalışsın?": "Où l’exécuter ?", "Bu bilgisayarda": "Sur cet ordinateur",
    "Yerel donanımını kullan": "Utiliser le matériel local", "Bulut API": "API cloud", "Fine-tuning girdileri": "Entrées de fine-tuning",
    "Hugging Face model kimliği": "Identifiant du modèle Hugging Face", "JSONL eğitim dosyası": "Fichier d’entraînement JSONL",
    "Dosya seç": "Choisir un fichier", "PLAN ÖZETİ": "RÉSUMÉ DU PLAN", "Hedef boyut": "Taille cible",
    "Eğitim planı oluştur": "Créer le plan d’entraînement", "Eğitimi durdur": "Arrêter l’entraînement",
    "Bilgini modele bağla.": "Reliez vos connaissances à un modèle.", "Kaynak belgeler": "Documents sources",
    "Kaynaklarına soru sor": "Interroger vos sources", "Sağlayıcı": "Fournisseur", "API adresi": "Adresse de l’API",
    "API anahtarı": "Clé API", "Soru": "Question", "Kaynaklı yanıt al": "Obtenir une réponse sourcée",
    "Yanıt hazırlanıyor…": "Préparation de la réponse…", "Kaynaklar": "Sources", "Kaldır": "Supprimer",
    "Araç seç, süreci öğren.": "Choisissez un outil et découvrez le processus.", "Güvenli indirme:": "Téléchargement sécurisé :",
    "Depoyu incele": "Examiner le dépôt", "İnceleniyor…": "Examen en cours…", "Akışta kullan": "Utiliser dans le flux",
    "Sabit commit’i ZIP olarak indir": "Télécharger le commit épinglé en ZIP", "GitHub’da aç": "Ouvrir sur GitHub",
    "Bilgisayarın neyi kaldırır?": "Que peut faire votre ordinateur ?", "Donanımı tara": "Analyser le matériel",
    "Yeniden tara": "Analyser à nouveau", "Taranıyor…": "Analyse en cours…", "Şimdi tara": "Analyser maintenant",
    "Tespit edilen donanım": "Matériel détecté", "Henüz tarama yapılmadı": "Aucune analyse effectuée",
    "Muhtemel kullanım alanları": "Utilisations possibles", "Önemli:": "Important :",
    "Yıldız": "Étoiles", "Lisans": "Licence", "Dal": "Branche", "Açıklama eklenmemiş.": "Aucune description.",
    "Bulunamadı": "Introuvable",
  },
  "pt-BR": {
    "MODEL DEVELOPMENT, MADE APPROACHABLE": "Desenvolvimento de modelos ao seu alcance",
    "Kendi modelini": "Comece a entender", "anlamaya başla.": "seu próprio modelo.",
    "Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.": "Treine modelos locais, adapte-os aos seus dados ou obtenha respostas baseadas nos seus documentos. O Morkbench transforma etapas complexas em um fluxo simples.",
    "TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.": "RAG com TXT/Markdown e ajuste fino com LoRA; dependências de ML para Python são necessárias.",
    "Fikirden çalışan": "Da ideia a um fluxo", "model akışına.": "de modelo funcional.",
    "Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.": "Escolha seu objetivo e o Morkbench mostrará as etapas e os recursos necessários.",
    "YOLLAR": "CAMINHOS", "03 seçenek": "03 opções",
    "Küçük bir modelin nasıl öğrendiğini keşfet.": "Descubra como um modelo pequeno aprende.",
    "Boyutunu seç": "Escolha o tamanho", "LoRA veya fine-tuning ile davranışını değiştir.": "Mude o comportamento com LoRA ou ajuste fino.",
    "RAG ile kendi kaynaklarından cevap al.": "Obtenha respostas das suas fontes com RAG.",
    "ARAÇ KATALOĞU": "CATÁLOGO DE FERRAMENTAS", "Öğrenerek inşa et": "Crie enquanto aprende",
    "GitHub’dan gelen açık eğitim örneği": "Exemplo aberto de treinamento do GitHub", "ÖNE ÇIKAN": "EM DESTAQUE",
    "Eğitim araçlarını aç": "Abrir ferramentas de treinamento",
    "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.": "Fluxos de exemplo para treinar um LLM pequeno do zero, com SFT e LoRA.",
    "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.": "LoRA e outros métodos eficientes de ajuste fino para modelos abertos compatíveis.",
    "Genel Bakış": "Visão geral", "Donanım Taraması": "Verificação de hardware", "Model Eğitimi": "Treinamento de modelos", "Bilgi Tabanı": "Base de conhecimento", "Eğitim Araçları": "Ferramentas de treinamento",
    "Çalışma Alanı": "Área de trabalho", "Yerel-öncelikli": "Prioridade local", "Yardım": "Ajuda", "Uygulama dili": "Idioma do aplicativo",
    "Bilgisayar bağlantısı": "Status do computador", "Donanım denetimi bekliyor": "Verificação de hardware pendente", "Yerel çalışma alanı": "Área de trabalho local",
    "Ücretsiz · Kişisel": "Grátis · Pessoal", "Yeni eğitim planı": "Novo plano de treinamento", "Yerel akışlar bağlandı.": "Os fluxos locais estão conectados.",
    "ÖNİZLEME": "PRÉVIA", "BAŞLAMAK İÇİN": "PARA COMEÇAR", "Nasıl başlamak istersin?": "Como você quer começar?",
    "Sıfırdan eğit": "Treinar do zero", "Modeli uyarla": "Adaptar um modelo", "Belgelerini bağla": "Conectar documentos",
    "Tüm araçlar": "Todas as ferramentas", "Eğitim akışını kur": "Configurar fluxo de treinamento", "Eğitim akışını kur.": "Configure um fluxo de treinamento.",
    "Yöntem": "Método", "Model": "Modelo", "Veri ve donanım": "Dados e hardware", "Gözden geçir": "Revisar",
    "Ne yapmak istiyorsun?": "O que você quer fazer?", "Model boyutunu seç": "Escolha o tamanho do modelo", "Hazır model boyutu": "Tamanho predefinido",
    "Özel boyut…": "Tamanho personalizado…", "Boyut aralığı": "Intervalo de tamanho", "Kendi parametre boyutun (B)": "Tamanho personalizado em parâmetros (B)",
    "Geçersiz değer": "Valor inválido", "Nerede çalışsın?": "Onde deve ser executado?", "Bu bilgisayarda": "Neste computador",
    "Yerel donanımını kullan": "Usar hardware local", "Bulut API": "API na nuvem", "Fine-tuning girdileri": "Entradas do fine-tuning",
    "Hugging Face model kimliği": "ID do modelo Hugging Face", "JSONL eğitim dosyası": "Arquivo de treinamento JSONL",
    "Dosya seç": "Escolher arquivo", "PLAN ÖZETİ": "RESUMO DO PLANO", "Hedef boyut": "Tamanho alvo",
    "Eğitim planı oluştur": "Criar plano de treinamento", "Eğitimi durdur": "Parar treinamento",
    "Bilgini modele bağla.": "Conecte seu conhecimento a um modelo.", "Kaynak belgeler": "Documentos de origem",
    "Kaynaklarına soru sor": "Pergunte às suas fontes", "Sağlayıcı": "Provedor", "API adresi": "Endereço da API",
    "API anahtarı": "Chave de API", "Soru": "Pergunta", "Kaynaklı yanıt al": "Obter resposta com fontes",
    "Yanıt hazırlanıyor…": "Preparando resposta…", "Kaynaklar": "Fontes", "Kaldır": "Remover",
    "Araç seç, süreci öğren.": "Escolha uma ferramenta e conheça o processo.", "Güvenli indirme:": "Download seguro:",
    "Depoyu incele": "Revisar repositório", "İnceleniyor…": "Analisando…", "Akışta kullan": "Usar no fluxo",
    "Sabit commit’i ZIP olarak indir": "Baixar commit fixado como ZIP", "GitHub’da aç": "Abrir no GitHub",
    "Bilgisayarın neyi kaldırır?": "O que seu computador consegue executar?", "Donanımı tara": "Verificar hardware",
    "Yeniden tara": "Verificar novamente", "Taranıyor…": "Verificando…", "Şimdi tara": "Verificar agora",
    "Tespit edilen donanım": "Hardware detectado", "Henüz tarama yapılmadı": "Nenhuma verificação realizada",
    "Muhtemel kullanım alanları": "Possíveis usos", "Önemli:": "Importante:",
    "Yıldız": "Estrelas", "Lisans": "Licença", "Dal": "Branch", "Açıklama eklenmemiş.": "Sem descrição.",
    "Bulunamadı": "Não encontrado",
  },
};

const LocaleContext = createContext<{
  language: Language;
  setLanguage: (language: Language) => void;
  t: (source: string) => string;
} | null>(null);

function useLocale() {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error("LocaleContext provider is missing.");
  return locale;
}

type HardwareProfile = {
  operatingSystem: string;
  architecture: string;
  cpuThreads: number;
  totalMemoryGib: number | null;
  availableMemoryGib: number | null;
  gpus: Array<{
    name: string;
    totalMemoryGib: number | null;
    availableMemoryGib: number | null;
  }>;
  gpuScanNote: string;
};

const modelSizeOptions = [
  "0.1", "0.3", "0.5", "0.8", "1", "1.5", "2", "2.5", "3", "4", "5", "6",
  "7", "8", "9", "10", "12", "13", "14", "20", "30", "32", "40", "50",
  "65", "70", "72", "80", "90", "100",
];

const trainers = [
  {
    name: "MiniMind",
    owner: "jingyaogong/minimind",
    description: "Küçük bir LLM’i sıfırdan eğitmekten SFT ve LoRA’ya kadar örnek akışlar.",
    tags: ["From scratch", "SFT", "LoRA"],
    featured: true,
  },
  {
    name: "Transformers + PEFT",
    owner: "huggingface/peft",
    description: "Uyumlu açık modellerde LoRA ve diğer parameter-efficient fine-tuning yöntemleri.",
    tags: ["Fine-tuning", "LoRA", "Local"],
    featured: false,
  },
];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
    blocks: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="10" width="8" height="11" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /></>,
    arrow: <><path d="M7 17 17 7" /><path d="M7 7h10v10" /></>,
    plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    cpu: <><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4" /><path d="M10 10h4v4h-4z" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z" /><path d="m19 14 1 2.5 2 1-2 1-1 2.5-1-2.5-2-1 2-1 1-2.5Z" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8m-8 4h8" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] ?? paths.spark}
    </svg>
  );
}

function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = window.localStorage.getItem("morkbench-language");
    return isLanguage(saved) ? saved : "tr";
  });
  const t = useCallback((source: string) => language === "en"
    ? englishTranslations[source] ?? source
    : language === "tr"
      ? turkishTranslations[source] ?? source
      : additionalTranslations[language]?.[source] ?? englishTranslations[source] ?? source, [language]);
  const [page, setPage] = useState<Page>("overview");
  const [mode, setMode] = useState<TrainingMode>("pretrain");
  const [selectedModel, setSelectedModel] = useState("1");
  const [customModelSize, setCustomModelSize] = useState("1");
  const [provider, setProvider] = useState<"local" | "api">("local");
  const [planReady, setPlanReady] = useState(false);
  const [hardware, setHardware] = useState<HardwareProfile | null>(null);
  const [scanState, setScanState] = useState<"idle" | "scanning" | "error">("idle");
  const [scanError, setScanError] = useState("");
  const [trainingState, setTrainingState] = useState<"idle" | "running" | "finished" | "stopped" | "error">("idle");
  const [trainingError, setTrainingError] = useState("");
  const [trainingLogs, setTrainingLogs] = useState<string[]>([]);

  useEffect(() => {
    window.localStorage.setItem("morkbench-language", language);
    document.documentElement.lang = language;
    document.title = language === "en" ? "Morkbench — Your model workshop" : language === "zh-CN" ? "Morkbench — 模型工作台" : language === "zh-TW" ? "Morkbench — 模型工作室" : language === "ja" ? "Morkbench — モデルワークショップ" : language === "ko" ? "Morkbench — 모델 워크벤치" : language === "es" ? "Morkbench — Tu taller de modelos" : language === "de" ? "Morkbench — Deine Modellwerkstatt" : language === "fr" ? "Morkbench — Votre atelier de modèles" : language === "pt-BR" ? "Morkbench — Sua oficina de modelos" : "Morkbench — Model atölyen";
  }, [language]);

  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    let unlistenLog: (() => void) | undefined;
    let unlistenFinished: (() => void) | undefined;
    void Promise.all([
      listen<string>("training-log", (event) => {
        setTrainingLogs((current) => [...current.slice(-99), event.payload]);
      }),
      listen<{ successful: boolean; stopped: boolean; exitCode: number | null }>("training-finished", (event) => {
        setTrainingState(event.payload.successful ? "finished" : event.payload.stopped ? "stopped" : "error");
        if (!event.payload.successful && !event.payload.stopped) {
          setTrainingError(t("Eğitim işlemi {code} koduyla tamamlandı.").replace("{code}", String(event.payload.exitCode ?? "bilinmeyen")));
        }
      }),
    ]).then(([logListener, finishedListener]) => {
      if (!active) {
        logListener();
        finishedListener();
        return;
      }
      unlistenLog = logListener;
      unlistenFinished = finishedListener;
    }).catch((reason: unknown) => setTrainingError(String(reason)));
    return () => {
      active = false;
      unlistenLog?.();
      unlistenFinished?.();
    };
  }, [language]);

  const pageTitles: Record<Page, string> = {
    overview: t("Genel Bakış"),
    hardware: t("Donanım Taraması"),
    training: t("Model Eğitimi"),
    rag: t("Bilgi Tabanı"),
    trainers: t("Eğitim Araçları"),
  };

  function createPlan() {
    setPlanReady(true);
  }

  async function scanHardware() {
    setScanState("scanning");
    setScanError("");
    try {
      setHardware(await invoke<HardwareProfile>("scan_hardware"));
      setScanState("idle");
    } catch (error) {
      setScanError(String(error));
      setScanState("error");
    }
  }

  return (
    <LocaleContext.Provider value={{ language, setLanguage, t }}>
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => setPage("overview")} aria-label={t("Morkbench ana sayfa")}>
          <span className="brand-mark"><span /></span>
          <span className="brand-name">morkbench<span className="brand-period">.</span></span>
        </a>

        <div className="workspace-label">{t("WORKSPACE")}</div>
        <nav className="main-nav" aria-label={t("Ana gezinme")}>
          <NavItem active={page === "overview"} icon="grid" onClick={() => setPage("overview")}>{t("Genel Bakış")}</NavItem>
          <NavItem active={page === "hardware"} icon="cpu" onClick={() => setPage("hardware")}>{t("Donanım Taraması")}</NavItem>
          <NavItem active={page === "training"} icon="layers" onClick={() => setPage("training")}>{t("Model Eğitimi")}</NavItem>
          <NavItem active={page === "rag"} icon="database" onClick={() => setPage("rag")}>{t("Bilgi Tabanı")}</NavItem>
          <NavItem active={page === "trainers"} icon="blocks" onClick={() => setPage("trainers")}>{t("Eğitim Araçları")}</NavItem>
        </nav>

        <div className="sidebar-bottom">
          <div className="local-card">
            <div className="local-icon"><Icon name="cpu" size={17} /></div>
            <div>
              <strong>{t("Bilgisayar bağlantısı")}</strong>
              <span>{hardware ? `${hardware.cpuThreads} ${t("CPU iş parçacığı · tarandı")}` : t("Donanım denetimi bekliyor")}</span>
            </div>
            <span className="status-dot" />
          </div>
          <button className="profile-button" type="button" onClick={() => setPage("overview")}>
            <span className="avatar">M</span>
            <span><strong>{t("Yerel çalışma alanı")}</strong><small>{t("Ücretsiz · Kişisel")}</small></span>
            <span className="profile-more">···</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>{t("Çalışma Alanı")}</span><span className="crumb-slash">/</span><strong>{pageTitles[page]}</strong></div>
          <div className="topbar-right">
            <span className="mode-indicator"><span className="status-dot" />{t("Yerel-öncelikli")}</span>
            <label className="language-control">
              <span className="visually-hidden">{t("Uygulama dili")}</span>
              <select aria-label={t("Uygulama dili")} value={language} onChange={(event) => {
                if (isLanguage(event.target.value)) setLanguage(event.target.value);
              }}>
                <option value="tr">Türkçe</option>
                <option value="en">English</option>
                <option value="zh-CN">简体中文</option>
                <option value="zh-TW">繁體中文</option>
                <option value="ja">日本語</option>
                <option value="ko">한국어</option>
                <option value="es">Español</option>
                <option value="de">Deutsch</option>
                <option value="fr">Français</option>
                <option value="pt-BR">Português (Brasil)</option>
              </select>
            </label>
            <button className="icon-button" type="button" aria-label={t("Yardım")} onClick={() => setPage("trainers")}>?</button>
          </div>
        </header>

        {page === "overview" && <Overview onNavigate={setPage} />}
        {page === "hardware" && <HardwareCheck profile={hardware} state={scanState} error={scanError} onScan={scanHardware} />}
        {page === "training" && (
          <Training
            mode={mode}
            setMode={(nextMode) => { setMode(nextMode); setPlanReady(false); }}
            selectedModel={selectedModel}
            setSelectedModel={(id) => { setSelectedModel(id); setPlanReady(false); }}
            customModelSize={customModelSize}
            setCustomModelSize={(size) => { setCustomModelSize(size); setPlanReady(false); }}
            provider={provider}
            setProvider={setProvider}
            planReady={planReady}
            onCreatePlan={createPlan}
            onBrowseTrainers={() => setPage("trainers")}
            trainingState={trainingState}
            setTrainingState={setTrainingState}
            trainingError={trainingError}
            setTrainingError={setTrainingError}
            trainingLogs={trainingLogs}
            setTrainingLogs={setTrainingLogs}
          />
        )}
        {page === "rag" && <KnowledgeBase />}
        {page === "trainers" && <TrainerCatalog onUse={() => setPage("training")} />}
      </main>
    </div>
    </LocaleContext.Provider>
  );
}

function NavItem({
  active,
  icon,
  onClick,
  children,
}: {
  active: boolean;
  icon: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button className={`nav-item${active ? " active" : ""}`} type="button" onClick={onClick}>
      <Icon name={icon} />
      <span>{children}</span>
      {active && <span className="nav-active-mark" />}
    </button>
  );
}

function PageIntro({ eyebrow, title, description, action }: { eyebrow: string; title: ReactNode; description: string; action?: ReactNode }) {
  return (
    <div className="page-intro">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function Overview({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useLocale();
  return (
    <div className="content">
      <PageIntro
        eyebrow={t("MODEL DEVELOPMENT, MADE APPROACHABLE")}
        title={<>{t("Kendi modelini")}<br /><span className="title-muted">{t("anlamaya başla.")}</span></>}
        description={t("Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştür.")}
        action={<button className="button button-dark" onClick={() => onNavigate("training")}><Icon name="plus" size={16} /> {t("Yeni eğitim planı")}</button>}
      />

      <div className="notice-bar">
        <span className="notice-icon"><Icon name="spark" size={17} /></span>
        <span><strong>{t("Yerel akışlar bağlandı.")}</strong> {t("TXT/Markdown RAG ve LoRA fine-tuning; Python ML bağımlılıkları gerektiğinde çalışır.")}</span>
        <span className="notice-label">{t("ÖNİZLEME")}</span>
      </div>

      <section className="overview-grid">
        <div className="welcome-panel">
          <div className="welcome-copy">
            <span className="panel-kicker">{t("BAŞLAMAK İÇİN")}</span>
            <h2>{t("Fikirden çalışan")}<br />{t("model akışına.")}</h2>
            <p>{t("Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.")}</p>
            <button className="button button-light" onClick={() => onNavigate("training")}>{t("Eğitim akışını kur")} <span className="button-arrow">↗</span></button>
          </div>
          <div className="orbit-art" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
            <div className="orbit-core"><span className="core-glyph">m</span></div>
            <span className="orbit-node node-a" /><span className="orbit-node node-b" /><span className="orbit-node node-c" />
          </div>
          <span className="welcome-index">01 — 03</span>
        </div>

        <div className="quick-panel">
          <div className="section-heading">
            <div><span className="panel-kicker">{t("YOLLAR")}</span><h2>{t("Nasıl başlamak istersin?")}</h2></div>
            <span className="quiet-count">{t("03 seçenek")}</span>
          </div>
          <QuickPath number="01" title={t("Sıfırdan eğit")} text={t("Küçük bir modelin nasıl öğrendiğini keşfet.")} tag={t("Boyutunu seç")} onClick={() => onNavigate("training")} />
          <QuickPath number="02" title={t("Modeli uyarla")} text={t("LoRA veya fine-tuning ile davranışını değiştir.")} tag="Fine-tuning" onClick={() => onNavigate("training")} />
          <QuickPath number="03" title={t("Belgelerini bağla")} text={t("RAG ile kendi kaynaklarından cevap al.")} tag="RAG" onClick={() => onNavigate("rag")} />
        </div>
      </section>

      <section className="bottom-grid">
        <div className="section-heading section-heading-row">
          <div><span className="panel-kicker">{t("ARAÇ KATALOĞU")}</span><h2>{t("Öğrenerek inşa et")}</h2></div>
          <button className="text-button" onClick={() => onNavigate("trainers")}>{t("Tüm araçlar")} <Icon name="arrow" size={14} /></button>
        </div>
        <div className="mini-trainer">
          <div className="trainer-symbol">mm</div>
          <div className="mini-trainer-copy"><strong>MiniMind</strong><span>{t("GitHub’dan gelen açık eğitim örneği")}</span></div>
          <span className="mini-tag">{t("ÖNE ÇIKAN")}</span>
          <button className="round-arrow" aria-label={t("Eğitim araçlarını aç")} onClick={() => onNavigate("trainers")}><Icon name="arrow" size={15} /></button>
        </div>
      </section>
    </div>
  );
}

function QuickPath({ number, title, text, tag, onClick }: { number: string; title: string; text: string; tag: string; onClick: () => void }) {
  return (
    <button className="quick-path" type="button" onClick={onClick}>
      <span className="path-number">{number}</span>
      <span className="path-copy"><strong>{title}</strong><small>{text}</small></span>
      <span className="path-tag">{tag}</span>
      <Icon name="arrow" size={16} />
    </button>
  );
}

function Training({
  mode,
  setMode,
  selectedModel,
  setSelectedModel,
  customModelSize,
  setCustomModelSize,
  provider,
  setProvider,
  planReady,
  onCreatePlan,
  onBrowseTrainers,
  trainingState,
  setTrainingState,
  trainingError,
  setTrainingError,
  trainingLogs,
  setTrainingLogs,
}: {
  mode: TrainingMode;
  setMode: (mode: TrainingMode) => void;
  selectedModel: string;
  setSelectedModel: (id: string) => void;
  customModelSize: string;
  setCustomModelSize: (size: string) => void;
  provider: "local" | "api";
  setProvider: (provider: "local" | "api") => void;
  planReady: boolean;
  onCreatePlan: () => void;
  onBrowseTrainers: () => void;
  trainingState: "idle" | "running" | "finished" | "stopped" | "error";
  setTrainingState: (state: "idle" | "running" | "finished" | "stopped" | "error") => void;
  trainingError: string;
  setTrainingError: (error: string) => void;
  trainingLogs: string[];
  setTrainingLogs: (logs: string[]) => void;
}) {
  const { language, t } = useLocale();
  const numericModelSize = selectedModel === "custom" ? Number(customModelSize) : Number(selectedModel);
  const validModelSize = Number.isFinite(numericModelSize)
    && numericModelSize >= 0.1
    && numericModelSize <= 100
    && Math.abs(numericModelSize * 10 - Math.round(numericModelSize * 10)) < 1e-8;
  const selectedModelLabel = validModelSize
    ? `${numericModelSize.toLocaleString(language === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1 })}B`
    : t("Geçersiz değer");
  const [baseModel, setBaseModel] = useState("");
  const [datasetPath, setDatasetPath] = useState("");
  async function chooseDataset() {
    const selected = await open({
      multiple: false,
      filters: [{ name: "JSONL eğitim verisi", extensions: ["jsonl"] }],
    });
    if (typeof selected === "string") setDatasetPath(selected);
  }

  async function startFineTuning() {
    setTrainingError("");
    setTrainingLogs([]);
    if (!baseModel.trim() || !datasetPath) {
      setTrainingError(t("Başlamadan önce Hugging Face model kimliğini ve JSONL veri dosyasını belirt."));
      return;
    }
    if (!window.confirm(t("\"{model}\" temel model ağırlıkları Hugging Face'ten indirilebilir (birkaç GiB olabilir). Fine-tuning verin yerel kalır. İndirmeyi ve yerel LoRA eğitimini başlatmayı onaylıyor musun?").replace("{model}", baseModel))) return;
    setTrainingState("running");
    try {
      const output = await invoke<string>("start_local_finetuning", {
        modelId: baseModel,
        datasetPath,
        confirmedModelDownload: true,
      });
      setTrainingLogs([t("Çıktı klasörü: {path}").replace("{path}", output)]);
    } catch (reason) {
      setTrainingState("error");
      setTrainingError(String(reason));
    }
  }

  async function stopFineTuning() {
    try {
      await invoke("stop_local_finetuning");
    } catch (reason) {
      setTrainingError(String(reason));
    }
  }

  return (
    <div className="content">
      <PageIntro eyebrow={t("TRAINING WORKSPACE")} title={t("Eğitim akışını kur.")} description={t("Önce amacını seç. Morkbench, model boyutunu ve çalışma ortamını ona göre açıklar.")} />
      <div className="step-strip"><span className="step-current">01 <b>{t("Yöntem")}</b></span><i /><span>02 <b>{t("Model")}</b></span><i /><span>03 <b>{t("Veri ve donanım")}</b></span><i /><span>04 <b>{t("Gözden geçir")}</b></span></div>

      <div className="training-layout">
        <div className="training-main">
          <section className="form-section">
            <div className="form-heading"><span className="section-number">01</span><div><h2>{t("Ne yapmak istiyorsun?")}</h2><p>{t("Başlangıç akışı yöntemine göre şekillenir.")}</p></div></div>
            <div className="mode-grid">
              <ModeCard active={mode === "pretrain"} icon="spark" title={t("Sıfırdan eğit")} description={t("Küçük bir dil modelini veriyle baştan eğit. Öğrenme ve deney için.")} onClick={() => setMode("pretrain")} />
              <ModeCard active={mode === "finetune"} icon="layers" title={t("Fine-tuning")} description={t("Hazır bir modeli kendi örneklerinle uyarla. LoRA daha az kaynak kullanabilir.")} onClick={() => setMode("finetune")} />
            </div>
          </section>

          <section className="form-section model-section">
            <div className="form-heading"><span className="section-number">02</span><div><h2>{t("Model boyutunu seç")}</h2><p>{t("Parametre sayısı arttıkça kapasite ve kaynak ihtiyacı genellikle artar.")}</p></div></div>
            <div className="model-size-controls">
              <label className="model-size-select">{t("Hazır model boyutu")}
                <select value={selectedModel} onChange={(event) => setSelectedModel(event.target.value)}>
                  {modelSizeOptions.map((size) => <option value={size} key={size}>{size}B {t("parametre")}</option>)}
                  <option value="custom">{t("Özel boyut…")}</option>
                </select>
              </label>
              <label className="model-size-range">{t("Boyut aralığı")} <strong>{selectedModelLabel}{selectedModel === "custom" ? ` · ${t("özel")}` : ""}</strong>
                <input
                  type="range"
                  aria-label={t("Model boyutu, 0.1B ile 100B")}
                  min="0.1"
                  max="100"
                  step="0.1"
                  value={selectedModel === "custom" ? (validModelSize ? numericModelSize : 0.1) : numericModelSize}
                  onChange={(event) => {
                    setSelectedModel("custom");
                    setCustomModelSize(event.target.value);
                  }}
                />
                <span><small>0.1B</small><small>100B</small></span>
              </label>
              {selectedModel === "custom" && <label className="model-custom-size">{t("Kendi parametre boyutun (B)")}
                <input
                  type="number"
                  min="0.1"
                  max="100"
                  step="0.1"
                  value={customModelSize}
                  onChange={(event) => setCustomModelSize(event.target.value)}
                  aria-invalid={!validModelSize}
                />
                <small>{t("0B geçerli değildir; özel boyut 0.1B ile 100B arasında, 0.1B adımlarla seçilir.")}</small>
                {!validModelSize && <small className="model-size-error" role="alert">{t("0.1B–100B aralığında, onda bir hassasiyetinde bir değer gir.")}</small>}
              </label>}
            </div>
            <div className="helper-note"><Icon name="cpu" size={16} /><span><strong>{t("Kesin donanım gereksinimi henüz hesaplanmıyor.")}</strong> {t("RAM/VRAM; yöntem, veri, batch size, quantization ve araç sürümüne göre değişir.")}</span></div>
          </section>

          <section className="form-section provider-section">
            <div className="form-heading"><span className="section-number">03</span><div><h2>{t("Nerede çalışsın?")}</h2><p>{t("İşlem başlamadan önce sağlayıcı, maliyet ve veri akışını göstereceğiz.")}</p></div></div>
            <div className="provider-switch">
              <button className={provider === "local" ? "provider-option active" : "provider-option"} onClick={() => setProvider("local")}><span className="provider-icon"><Icon name="cpu" /></span><span><strong>{t("Bu bilgisayarda")}</strong><small>{t("Yerel donanımını kullan")}</small></span><span className="radio checked" /></button>
              <button className={provider === "api" ? "provider-option active" : "provider-option"} onClick={() => setProvider("api")}><span className="provider-icon cloud-icon">↗</span><span><strong>{t("Bulut API")}</strong><small>{t("Destekleyen sağlayıcılarda")}</small></span><span className={`radio${provider === "api" ? " checked" : ""}`} /></button>
            </div>
            <div className="inline-warning"><span>i</span><p>{provider === "local" ? t("Yerel LoRA fine-tuning çalıştırıcısı bağlandı. Model ağırlıkları açık onaydan sonra indirilir; veri dosyan bilgisayarında kalır.") : t("Bulut fine-tuning bu sürümde bağlı değil. API seçeneği yalnızca plan taslağı oluşturur; sağlayıcıya istek göndermez.")}</p></div>
          </section>

          <section className="form-section">
            <div className="form-heading"><span className="section-number">04</span><div><h2>{t("Fine-tuning girdileri")}</h2><p>{t("LoRA, mevcut bir causal language model üzerinde çalışır.")}</p></div></div>
            <div className="runner-fields">
              <label>{t("Hugging Face model kimliği")}<input value={baseModel} onChange={(event) => setBaseModel(event.target.value)} placeholder="Qwen/Qwen2.5-1.5B" /></label>
              <div className="dataset-picker"><span>{t("JSONL eğitim dosyası")}</span><button className="button button-outline" type="button" onClick={() => void chooseDataset()}>{t("Dosya seç")}</button><small>{datasetPath || t("Her satırda text veya messages alanı beklenir.")}</small></div>
            </div>
            <div className="inline-warning"><span>i</span><p>{mode === "finetune" ? t("Seçilen {size} yalnızca hedef boyut önerisidir; gerçek parametre sayısını temel model kimliği belirler. Bu bilgisayardaki Python ortamında torch, transformers, peft ve accelerate kurulu olmalı.").replace("{size}", selectedModelLabel) : t("Sıfırdan eğitim henüz bu çalıştırıcıda desteklenmiyor. Eğitim Araçları bölümünden MiniMind kaynağını sabit commit ile inceleyip indirebilirsin; MiniMind'in ana akışı yaklaşık 64M parametrelidir.")}</p></div>
          </section>
        </div>

        <aside className="plan-aside">
          <div className="plan-card">
            <span className="panel-kicker">{t("PLAN ÖZETİ")}</span>
            <h3>{mode === "pretrain" ? t("Sıfırdan eğitim") : t("Fine-tuning")}</h3>
            <div className="plan-row"><span>{t("Hedef boyut")}</span><strong>{selectedModelLabel}{selectedModel === "custom" ? ` · ${t("özel")}` : ""}</strong></div>
            <div className="plan-row"><span>{t("Çalışma alanı")}</span><strong>{provider === "local" ? t("Yerel") : "API"}</strong></div>
            <div className="plan-divider" />
            <div className="plan-tip"><span className="tip-icon"><Icon name="spark" size={15} /></span><p>{mode === "pretrain" ? t("Sıfırdan eğitim, fine-tuning’den çok daha fazla veri ve hesaplama isteyebilir. Donanımına göre uygunluk kontrolü sonraki aşamada eklenecek.") : t("Fine-tuning için LoRA gibi parametre-verimli seçenekleri değerlendirebilirsin; gereken bellek ayarlara ve temel modele bağlıdır.")}</p></div>
            <button className="button button-dark plan-button" onClick={onCreatePlan} disabled={!validModelSize}>{t("Eğitim planı oluştur")} <span>→</span></button>
            {planReady && <p className="plan-confirmation" role="status">{t("Taslak plan hazır. Eğitim yalnızca ayrı başlatma düğmesiyle çalışır.")}</p>}
            {mode === "finetune" && provider === "local" && <button className="button button-outline plan-button" onClick={() => void startFineTuning()} disabled={!validModelSize || trainingState === "running" || !datasetPath || !baseModel.trim()}>{trainingState === "running" ? t("LoRA çalışıyor…") : trainingState === "stopped" ? t("Eğitim durduruldu · yeniden başlat") : t("Yerel LoRA eğitimi başlat")} <span>→</span></button>}
            {trainingState === "running" && <button className="small-text-button" type="button" onClick={() => void stopFineTuning()}>{t("Eğitimi durdur")}</button>}
            {trainingError && <p className="scan-error" role="alert">{t(trainingError)}</p>}
            {trainingLogs.length > 0 && <pre className="training-log" aria-live="polite">{trainingLogs.join("\n")}</pre>}
            <p className="plan-footnote">{t("Plan taslağı çalıştırılmaz. Yerel eğitim için ayrıca başlatma ve model indirme onayı gerekir.")}</p>
          </div>
          <button className="aside-link" onClick={onBrowseTrainers}><span className="aside-link-icon"><Icon name="blocks" size={16} /></span><span><strong>{t("Hazır eğitim aracı mı arıyorsun?")}</strong><small>{t("GitHub araç kataloğunu keşfet")}</small></span><Icon name="arrow" size={14} /></button>
        </aside>
      </div>
    </div>
  );
}

function ModeCard({ active, icon, title, description, onClick }: { active: boolean; icon: string; title: string; description: string; onClick: () => void }) {
  return (
    <button className={`mode-card${active ? " active" : ""}`} onClick={onClick}>
      <span className="mode-icon"><Icon name={icon} size={19} /></span>
      <span className="mode-check"><span className={`radio${active ? " checked" : ""}`}>{active && <Icon name="check" size={11} />}</span></span>
      <strong>{title}</strong>
      <small>{description}</small>
    </button>
  );
}

type RagDocument = { id: string; name: string; chunks: number };
type RagAnswer = { text: string; sources: Array<{ name: string; excerpt: string }> };

function KnowledgeBase() {
  const { t } = useLocale();
  const [documents, setDocuments] = useState<RagDocument[]>([]);
  const [provider, setProvider] = useState<"ollama" | "openai-compatible">("ollama");
  const [endpoint, setEndpoint] = useState("http://127.0.0.1:11434");
  const [model, setModel] = useState("qwen2.5:3b");
  const [apiKey, setApiKey] = useState("");
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<RagAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refreshDocuments() {
    if (!isTauri()) {
      setError(t("Belge ve model bağlantıları Tauri masaüstü uygulamasında kullanılabilir."));
      return;
    }
    setDocuments(await invoke<RagDocument[]>("list_documents"));
  }

  useEffect(() => {
    void refreshDocuments().catch((reason: unknown) => setError(t(String(reason))));
  }, [t]);

  async function chooseFiles() {
    setError("");
    setNotice("");
    if (!isTauri()) {
      setError(t("Dosya seçimi için Morkbench masaüstü uygulamasını aç."));
      return;
    }
    try {
      const selected = await open({
        multiple: true,
        filters: [{ name: "Metin belgeleri", extensions: ["txt", "md"] }],
      });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      const added = await invoke<RagDocument[]>("index_documents", { paths });
      await refreshDocuments();
      setNotice(t("{count} belge yerel bilgi tabanına işlendi.").replace("{count}", String(added.length)));
    } catch (reason) {
      setError(t(String(reason)));
    }
  }

  async function removeDocument(id: string, name: string) {
    setError("");
    try {
      await invoke("remove_document", { id });
      await refreshDocuments();
      setNotice(t("{name} bilgi tabanından kaldırıldı.").replace("{name}", name));
    } catch (reason) {
      setError(t(String(reason)));
    }
  }

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (provider === "openai-compatible" && !window.confirm(t("Soru ve eşleşen belge parçaları seçtiğin HTTPS sağlayıcısına gönderilecek. Devam edilsin mi?"))) return;
    setBusy(true);
    setAnswer(null);
    try {
      setAnswer(await invoke<RagAnswer>("ask_knowledge_base", {
        request: { query, provider, endpoint, model, apiKey: provider === "openai-compatible" ? apiKey : null },
      }));
    } catch (reason) {
      setError(t(String(reason)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="content">
      <PageIntro eyebrow={t("RETRIEVAL-AUGMENTED GENERATION")} title={t("Bilgini modele bağla.")} description={t("RAG, modelin ağırlıklarını eğitmeden seçtiğin belgelerden ilgili parçaları bulup cevaplara kaynak ekler.")} />
      <div className="notice-bar"><span className="notice-icon"><Icon name="file" size={17} /></span><span><strong>{t("Yerel bilgi tabanı.")}</strong> {t("TXT ve Markdown dosyaları bu bilgisayarda bölümlenir ve saklanır. Bulut sağlayıcısı seçilirse eşleşen bölümler cevap üretmek için gönderilir.")}</span><span className="notice-label">{t("YEREL ÖNCELİKLİ")}</span></div>
      <section className="rag-panel">
        <div className="rag-panel-heading"><span className="rag-icon"><Icon name="database" size={20} /></span><div><h2>{t("Kaynak belgeler")}</h2><p>{t("TXT ve Markdown; dosya başına 25 MiB, toplam indeks 100 MiB sınırı.")}</p></div></div>
        <button className="drop-zone" type="button" onClick={() => void chooseFiles()}>
          <span className="drop-plus"><Icon name="plus" size={21} /></span>
          <strong>{t("Dosya seç")}</strong>
          <small>{t("Dosya içeriği yerel uygulama verisine yazılır; varsayılan olarak dışarı gönderilmez.")}</small>
        </button>
        {documents.length > 0 && <div className="file-list"><div className="file-list-title">{documents.length} {t("belge indekslendi")}</div>{documents.map((document) => <div className="file-row" key={document.id}><Icon name="file" size={16} /><span>{document.name} · {document.chunks} {t("bölüm")}</span><button className="small-text-button" type="button" onClick={() => void removeDocument(document.id, document.name)}>{t("Kaldır")}</button></div>)}</div>}

        <form className="rag-query" onSubmit={(event) => void ask(event)}>
          <div className="rag-panel-heading"><span className="rag-icon"><Icon name="spark" size={20} /></span><div><h2>{t("Kaynaklarına soru sor")}</h2><p>{t("En iyi eşleşen dört bölüm yanıt bağlamı olarak kullanılır.")}</p></div></div>
          <div className="rag-settings">
            <label>{t("Sağlayıcı")}<select value={provider} onChange={(event) => { const next = event.target.value as typeof provider; setProvider(next); setEndpoint(next === "ollama" ? "http://127.0.0.1:11434" : "https://api.openai.com"); setModel(next === "ollama" ? "qwen2.5:3b" : "gpt-4o-mini"); }}><option value="ollama">{t("Ollama (yerel)")}</option><option value="openai-compatible">{t("OpenAI uyumlu API")}</option></select></label>
            <label>{t("Model")}<input value={model} onChange={(event) => setModel(event.target.value)} required /></label>
            <label>{t("API adresi")}<input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} required /></label>
            {provider === "openai-compatible" && <label>{t("API anahtarı")} <span className="muted-label">{t("(saklanmaz)")}</span><input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} required /></label>}
          </div>
          <label className="rag-question">{t("Soru")}<textarea value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Belgelerindeki ana fikir nedir?")} maxLength={4000} required /></label>
          <button className="button button-dark" type="submit" disabled={busy || documents.length === 0}>{busy ? t("Yanıt hazırlanıyor…") : t("Kaynaklı yanıt al")} <span>→</span></button>
        </form>
        {error && <div className="scan-error" role="alert">{t(error)}</div>}
        {notice && <p className="plan-confirmation" role="status">{notice}</p>}
        {answer && <section className="rag-answer"><span className="panel-kicker">{t("YANIT")}</span><p>{answer.text}</p><strong>{t("Kaynaklar")}</strong>{answer.sources.map((source, index) => <blockquote key={`${source.name}-${index}`}><b>[{index + 1}] {source.name}</b><span>{source.excerpt}</span></blockquote>)}</section>}
      </section>
    </div>
  );
}

type TrainerReview = {
  owner: string;
  repository: string;
  description: string | null;
  defaultBranch: string;
  revision: string;
  license: string | null;
  stars: number;
  dependencies: string[];
  riskyFiles: string[];
};

function TrainerCatalog({ onUse }: { onUse: () => void }) {
  const { language, t } = useLocale();
  const [review, setReview] = useState<TrainerReview | null>(null);
  const [reviewing, setReviewing] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [approved, setApproved] = useState(false);

  async function inspect(owner: string) {
    if (!isTauri()) {
      setReviewError(t("GitHub depo incelemesi Morkbench masaüstü uygulamasında kullanılabilir."));
      return;
    }
    const [account, repository] = owner.split("/");
    setReviewing(owner);
    setReviewError("");
    setReviewNotice("");
    setApproved(false);
    setReview(null);
    try {
      setReview(await invoke<TrainerReview>("review_trainer", { owner: account, repository }));
    } catch (reason) {
      setReviewError(t(String(reason)));
    } finally {
      setReviewing("");
    }
  }

  async function download() {
    if (!review || !approved) return;
    setReviewError("");
    setReviewNotice("");
    try {
      const path = await invoke<string>("download_trainer", {
        owner: review.owner,
        repository: review.repository,
        revision: review.revision,
      });
      setReviewNotice(t("Kaynak arşivi indirildi: {path} — otomatik olarak çalıştırılmadı.").replace("{path}", path));
    } catch (reason) {
      setReviewError(t(String(reason)));
    }
  }

  return (
    <div className="content">
      <PageIntro eyebrow={t("OPEN-SOURCE TRAINERS")} title={t("Araç seç, süreci öğren.")} description={t("GitHub projelerini eğitim yöntemine göre keşfet. Kurulum ve çalıştırma öncesi kaynak, sürüm ve gereksinimleri incele.")} />
      <div className="catalog-safety"><span className="safety-shield">!</span><p><strong>{t("Güvenli indirme:")}</strong> {t("Morkbench depo lisansını, sabit commit’i, bağımlılık dosyalarını ve kurulum betiklerini incelemene sunar. İndirme açık onay gerektirir; arşiv asla otomatik çalıştırılmaz.")}</p></div>
      <div className="catalog-toolbar"><div><span className="filter-pill active">{t("Tümü")} <b>02</b></span><span className="filter-pill">{t("Sıfırdan eğitim")}</span><span className="filter-pill">{t("Fine-tuning")}</span></div><span className="catalog-sort">{t("Kaynak: GitHub")}</span></div>
      <div className="trainer-list">
        {trainers.map((trainer, index) => (
          <article className={`trainer-card${trainer.featured ? " featured" : ""}`} key={trainer.owner}>
            <div className="trainer-number">0{index + 1}</div>
            <div className="trainer-main">
              <div className="trainer-title-line"><h2>{trainer.name}</h2>{trainer.featured && <span className="featured-label">{t("ÖNERİLEN BAŞLANGIÇ")}</span>}</div>
              <a className="repo-link" href={`https://github.com/${trainer.owner}`} target="_blank" rel="noreferrer">{trainer.owner} <Icon name="arrow" size={12} /></a>
              <p>{t(trainer.description)}</p>
              <div className="trainer-tags">{trainer.tags.map((tag) => <span key={tag}>{t(tag)}</span>)}</div>
            </div>
            <div className="trainer-actions">
              <span className="repo-source"><span className="source-dot" />{t("GitHub kaynak")}</span>
              <button className="button button-outline" disabled={reviewing === trainer.owner} onClick={() => void inspect(trainer.owner)}>{reviewing === trainer.owner ? t("İnceleniyor…") : t("Depoyu incele")}</button>
              <button className="button button-outline" onClick={onUse}>{t("Akışta kullan")} <span>→</span></button>
            </div>
          </article>
        ))}
      </div>
      {review && <section className="trainer-review">
        <div className="section-heading"><div><span className="panel-kicker">{t("SABİT REVİZYON İNCELEMESİ")}</span><h2>{review.owner}/{review.repository}</h2></div><a className="repo-link" href={`https://github.com/${review.owner}/${review.repository}/tree/${review.revision}`} target="_blank" rel="noreferrer">{t("GitHub’da aç")} <Icon name="arrow" size={12} /></a></div>
        <p>{review.description ?? t("Açıklama eklenmemiş.")}</p>
        <div className="review-grid"><span>{t("Lisans")} <b>{review.license ?? t("Belirtilmemiş — kullanmadan önce doğrula")}</b></span><span>{t("Yıldız")} <b>{review.stars.toLocaleString(language === "tr" ? "tr-TR" : "en-US")}</b></span><span>{t("Dal")} <b>{review.defaultBranch}</b></span><span>Commit <code>{review.revision}</code></span></div>
        <div className="review-files"><strong>{t("Bağımlılık tanımları")}</strong><span>{review.dependencies.length ? review.dependencies.join(", ") : t("Bulunamadı")}</span><strong>{t("Kurulum ve çalıştırma dosyaları (yalnızca ad taraması)")}</strong><span>{review.riskyFiles.length ? review.riskyFiles.join(", ") : t("Bulunamadı")}</span></div>
        <label className="review-approval"><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} />{t("Sabitlenmiş kaynağı ve lisans durumunu inceledim; ZIP arşivini indirmeyi onaylıyorum.")}</label>
        <button className="button button-dark" disabled={!approved} onClick={() => void download()}>{t("Sabit commit’i ZIP olarak indir")}</button>
      </section>}
      {reviewError && <div className="scan-error" role="alert">{t(reviewError)}</div>}
      {reviewNotice && <p className="plan-confirmation" role="status">{reviewNotice}</p>}
      <div className="catalog-footer"><Icon name="spark" size={16} /><span>{t("Kaynak arşivleri indirilebilir; çalıştırma kullanıcı tarafından ayrıca yapılmalıdır.")}</span></div>
    </div>
  );
}

function HardwareCheck({
  profile,
  state,
  error,
  onScan,
}: {
  profile: HardwareProfile | null;
  state: "idle" | "scanning" | "error";
  error: string;
  onScan: () => void;
}) {
  const { language, t } = useLocale();
  const formatMemory = (value: number) => value.toLocaleString(language === "tr" ? "tr-TR" : "en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const osNames: Record<string, string> = { linux: "Linux", macos: "macOS", windows: "Windows" };
  const memory = profile?.totalMemoryGib ?? null;
  const primaryGpu = profile?.gpus[0];
  const vram = primaryGpu?.totalMemoryGib ?? null;
  const workflowAdvice = !profile
    ? t("Taramayı çalıştırınca bu bilgisayar için yaklaşık öneriler burada görünecek.")
    : vram !== null && vram >= 16
      ? t("Bulunan GPU, düşük bellekli fine-tuning denemeleri için umut verici. Model, yöntem ve boş VRAM'e göre ayrıca doğrulanmalı.")
      : vram !== null && vram >= 8
        ? t("Bulunan GPU, küçük quantized modeller ve sınırlı LoRA denemeleri için değerlendirilebilir. Büyük modelleri sıfırdan eğitmek için yeterli olduğu varsayılmamalı.")
        : vram !== null
          ? t("GPU belleği sınırlı görünüyor. RAG ve küçük quantized modeller daha uygun ilk denemeler; eğitimden önce çalışma-özel kontrol gerekli.")
          : t("CPU ve RAM bilgisi alındı ancak desteklenen GPU bilgisi yok. RAG ve küçük quantized inference değerlendirilebilir; fine-tuning ve eğitim için GPU uygunluğu henüz doğrulanamıyor.");

  return (
    <div className="content">
      <PageIntro
        eyebrow={t("LOCAL CAPABILITY CHECK")}
        title={t("Bilgisayarın neyi kaldırır?")}
        description={t("İşletim sistemi, işlemci ve bellek bilgilerini yerel olarak tara. Morkbench bulunan donanıma göre olası iş akışlarını açıklar; eğitim garantisi vermez.")}
        action={<button className="button button-dark" onClick={onScan} disabled={state === "scanning"}><Icon name="cpu" size={16} />{state === "scanning" ? t("Taranıyor…") : profile ? t("Yeniden tara") : t("Donanımı tara")}</button>}
      />
      <div className="scan-privacy"><Icon name="check" size={15} /><span>{t("Tarama bu bilgisayarda yapılır. Donanım bilgileri bir API’ye gönderilmez.")}</span></div>
      {state === "error" && <div className="scan-error" role="alert"><strong>{t("Tarama tamamlanamadı.")}</strong><span>{t(error)}</span><small>{t("Masaüstü uygulamasını açıp tekrar dene.")}</small></div>}

      <div className="hardware-layout">
        <section className="hardware-panel">
          <div className="section-heading">
          <div><span className="panel-kicker">{t("SİSTEM PROFİLİ")}</span><h2>{profile ? t("Tespit edilen donanım") : t("Henüz tarama yapılmadı")}</h2></div>
          {profile && <span className="scan-badge"><span className="source-dot" />{t("TARAMA TAMAMLANDI")}</span>}
          </div>
          {profile ? (
            <div className="spec-grid">
              <Spec label={t("İŞLETİM SİSTEMİ")} value={osNames[profile.operatingSystem] ?? profile.operatingSystem} detail={profile.architecture} />
              <Spec label={t("CPU İŞ PARÇACIĞI")} value={`${profile.cpuThreads}`} detail={t("Mantıksal işlemci sayısı")} />
              <Spec label={t("TOPLAM RAM")} value={memory === null ? t("Bilinmiyor") : `${formatMemory(memory)} GiB`} detail={profile.availableMemoryGib === null ? t("Kullanılabilir miktar alınamadı") : `${formatMemory(profile.availableMemoryGib)} GiB ${t("kullanılabilir")}`} />
              <Spec label={t("DESTEKLENEN GPU")} value={profile.gpus.length ? profile.gpus.map((gpu) => gpu.name).join(", ") : t("Algılanmadı")} detail={t(profile.gpuScanNote)} />
              {profile.gpus.map((gpu) => (
                <Spec key={gpu.name} label={t("GPU BELLEĞİ")} value={gpu.totalMemoryGib === null ? t("Bilinmiyor") : `${formatMemory(gpu.totalMemoryGib)} GiB`} detail={gpu.availableMemoryGib === null ? t("Boş bellek alınamadı") : `${formatMemory(gpu.availableMemoryGib)} GiB ${t("şu an boş")}`} />
              ))}
            </div>
          ) : (
            <div className="hardware-empty"><span className="empty-chip"><Icon name="cpu" size={22} /></span><strong>{t("Yerel taramayla başlayalım")}</strong><p>{t("Donanım kontrolü, bu bilgisayarda çalışacak model akışlarını seçmene yardımcı olur.")}</p><button className="button button-outline" onClick={onScan} disabled={state === "scanning"}>{state === "scanning" ? t("Taranıyor…") : t("Şimdi tara")} <span>→</span></button></div>
          )}
        </section>

        <aside className="recommendation-card">
          <span className="panel-kicker">{t("İLK DEĞERLENDİRME")}</span>
          <h2>{profile ? t("Muhtemel kullanım alanları") : t("Tarama neleri kontrol eder?")}</h2>
          {profile ? (
            <>
              <p className="recommendation-intro">{workflowAdvice}</p>
              <div className="recommendation-list">
                <Recommendation title="RAG" status={t("Düşük kaynakla denenebilir")} kind="good" />
                <Recommendation title={t("Yerel inference")} status={memory !== null && memory >= 8 ? t("Küçük quantized modeller") : t("Bellek bilgisi gerekli")} kind={memory !== null ? "neutral" : "unknown"} />
                <Recommendation title={t("Fine-tuning")} status={vram !== null ? t("Yöntem ve VRAM'e bağlı") : t("GPU uygunluğu bilinmiyor")} kind={vram !== null ? "neutral" : "unknown"} />
                <Recommendation title={t("Sıfırdan eğitim")} status={t("Küçük eğitim örneğiyle başla")} kind="neutral" />
              </div>
            </>
          ) : (
            <div className="check-list">
              <div><span>01</span> {t("CPU ve işletim sistemi")}</div>
              <div><span>02</span> {t("Toplam ve kullanılabilir RAM")}</div>
              <div><span>03</span> {t("GPU adı ve destekleniyorsa VRAM")}</div>
              <div><span>04</span> {t("Model akışlarına dair ihtiyatlı öneri")}</div>
            </div>
          )}
          <div className="caveat"><strong>{t("Önemli:")}</strong> {t("Parametre sayısı tek başına yeterli değildir. Quantization, batch size, context, veri seti ve eğitim yöntemi belleği ve süreyi değiştirir.")}</div>
        </aside>
      </div>
      <p className="hardware-footnote">{t("GPU adları NVIDIA `nvidia-smi`, Linux `lspci`, Windows WMI veya macOS `system_profiler` üzerinden alınır. VRAM ölçümü her donanımda bulunmayabilir; Apple Silicon belleği sistem RAM’iyle paylaşır.")}</p>
    </div>
  );
}

function Spec({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="spec-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function Recommendation({ title, status, kind }: { title: string; status: string; kind: "good" | "neutral" | "unknown" }) {
  return <div className="recommendation-row"><span className={`recommendation-dot ${kind}`} /><strong>{title}</strong><small>{status}</small></div>;
}

export default App;
