import { useState, type ChangeEvent, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";

type Page = "overview" | "hardware" | "training" | "rag" | "trainers";
type TrainingMode = "pretrain" | "finetune";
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

const models = [
  {
    id: "1b",
    size: "1B",
    name: "Compact",
    description: "Daha küçük başlangıç. Denemeler daha hızlı ve kaynak gereksinimi görece düşük.",
    note: "Hafif başlangıç",
    level: "1B sınıfı",
  },
  {
    id: "2b",
    size: "2B",
    name: "Core",
    description: "Daha fazla kapasite; bellek ve çalışma süresi seçilen eğitime göre yükselir.",
    note: "Dengeli deney",
    level: "2B sınıfı",
  },
  {
    id: "2-5b",
    size: "2.5B",
    name: "Core+",
    description: "Ara boyut seçeneği. Eğitim yöntemi ve veri miktarı kaynak ihtiyacını etkiler.",
    note: "Ara boyut",
    level: "2.5B sınıfı",
  },
  {
    id: "3b",
    size: "3B",
    name: "Plus",
    description: "Daha yüksek kapasite; yerel çalıştırmadan önce donanım uyumluluğunu kontrol et.",
    note: "Gelişmiş",
    level: "3B sınıfı",
  },
  {
    id: "4b",
    size: "4B",
    name: "Pro",
    description: "Büyüyen bellek ve hesaplama ihtiyacı. Fine-tuning yöntemi sonucu değiştirir.",
    note: "Daha ağır",
    level: "4B sınıfı",
  },
  {
    id: "5b",
    size: "5B",
    name: "Max",
    description: "Bu listedeki en büyük seçenek. Donanım ve eğitim maliyetini önce değerlendir.",
    note: "En yüksek kaynak",
    level: "5B sınıfı",
  },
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
  const [page, setPage] = useState<Page>("overview");
  const [mode, setMode] = useState<TrainingMode>("pretrain");
  const [selectedModel, setSelectedModel] = useState("1b");
  const [provider, setProvider] = useState<"local" | "api">("local");
  const [files, setFiles] = useState<string[]>([]);
  const [planReady, setPlanReady] = useState(false);
  const [hardware, setHardware] = useState<HardwareProfile | null>(null);
  const [scanState, setScanState] = useState<"idle" | "scanning" | "error">("idle");
  const [scanError, setScanError] = useState("");

  const pageTitles: Record<Page, string> = {
    overview: "Genel Bakış",
    hardware: "Donanım Taraması",
    training: "Model Eğitimi",
    rag: "Bilgi Tabanı",
    trainers: "Eğitim Araçları",
  };

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []).map((file) => file.name);
    setFiles((current) => [...new Set([...current, ...selected])]);
  }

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
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => setPage("overview")} aria-label="Morkbench ana sayfa">
          <span className="brand-mark"><span /></span>
          <span className="brand-name">morkbench<span className="brand-period">.</span></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Ana gezinme">
          <NavItem active={page === "overview"} icon="grid" onClick={() => setPage("overview")}>Genel Bakış</NavItem>
          <NavItem active={page === "hardware"} icon="cpu" onClick={() => setPage("hardware")}>Donanım Taraması</NavItem>
          <NavItem active={page === "training"} icon="layers" onClick={() => setPage("training")}>Model Eğitimi</NavItem>
          <NavItem active={page === "rag"} icon="database" onClick={() => setPage("rag")}>Bilgi Tabanı</NavItem>
          <NavItem active={page === "trainers"} icon="blocks" onClick={() => setPage("trainers")}>Eğitim Araçları</NavItem>
        </nav>

        <div className="sidebar-bottom">
          <div className="local-card">
            <div className="local-icon"><Icon name="cpu" size={17} /></div>
            <div>
              <strong>Bilgisayar bağlantısı</strong>
              <span>{hardware ? `${hardware.cpuThreads} CPU iş parçacığı · tarandı` : "Donanım denetimi bekliyor"}</span>
            </div>
            <span className="status-dot" />
          </div>
          <button className="profile-button" type="button" onClick={() => setPage("overview")}>
            <span className="avatar">M</span>
            <span><strong>Yerel çalışma alanı</strong><small>Ücretsiz · Kişisel</small></span>
            <span className="profile-more">···</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Çalışma Alanı</span><span className="crumb-slash">/</span><strong>{pageTitles[page]}</strong></div>
          <div className="topbar-right">
            <span className="mode-indicator"><span className="status-dot" />Yerel-öncelikli</span>
            <button className="icon-button" type="button" aria-label="Yardım" onClick={() => setPage("trainers")}>?</button>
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
            provider={provider}
            setProvider={setProvider}
            planReady={planReady}
            onCreatePlan={createPlan}
            onBrowseTrainers={() => setPage("trainers")}
          />
        )}
        {page === "rag" && <KnowledgeBase files={files} onFiles={addFiles} />}
        {page === "trainers" && <TrainerCatalog onUse={() => setPage("training")} />}
      </main>
    </div>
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
  return (
    <div className="content">
      <PageIntro
        eyebrow="MODEL DEVELOPMENT, MADE APPROACHABLE"
        title={<>Kendi modelini<br /><span className="title-muted">anlamaya başla.</span></>}
        description="Yerel modelleri eğit, verine uyarla veya belgelerinden kaynaklı cevaplar üret. Morkbench karmaşık adımları anlaşılır bir akışa dönüştürür."
        action={<button className="button button-dark" onClick={() => onNavigate("training")}><Icon name="plus" size={16} /> Yeni eğitim planı</button>}
      />

      <div className="notice-bar">
        <span className="notice-icon"><Icon name="spark" size={17} /></span>
        <span><strong>İlk prototip.</strong> Donanım taraması CPU/RAM ve NVIDIA GPU’yu (varsa) denetler; eğitim motoru henüz bağlanmadı.</span>
        <span className="notice-label">ÖNİZLEME</span>
      </div>

      <section className="overview-grid">
        <div className="welcome-panel">
          <div className="welcome-copy">
            <span className="panel-kicker">BAŞLAMAK İÇİN</span>
            <h2>Fikirden çalışan<br />model akışına.</h2>
            <p>Ne yapmak istediğini seç; Morkbench sana gereken adımları ve kaynakları göstersin.</p>
            <button className="button button-light" onClick={() => onNavigate("training")}>Eğitim akışını kur <span className="button-arrow">↗</span></button>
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
            <div><span className="panel-kicker">YOLLAR</span><h2>Nasıl başlamak istersin?</h2></div>
            <span className="quiet-count">03 seçenek</span>
          </div>
          <QuickPath number="01" title="Sıfırdan eğit" text="Küçük bir modelin nasıl öğrendiğini keşfet." tag="Boyutunu seç" onClick={() => onNavigate("training")} />
          <QuickPath number="02" title="Modeli uyarla" text="LoRA veya fine-tuning ile davranışını değiştir." tag="Fine-tuning" onClick={() => onNavigate("training")} />
          <QuickPath number="03" title="Belgelerini bağla" text="RAG ile kendi kaynaklarından cevap al." tag="RAG" onClick={() => onNavigate("rag")} />
        </div>
      </section>

      <section className="bottom-grid">
        <div className="section-heading section-heading-row">
          <div><span className="panel-kicker">ARAÇ KATALOĞU</span><h2>Öğrenerek inşa et</h2></div>
          <button className="text-button" onClick={() => onNavigate("trainers")}>Tüm araçlar <Icon name="arrow" size={14} /></button>
        </div>
        <div className="mini-trainer">
          <div className="trainer-symbol">mm</div>
          <div className="mini-trainer-copy"><strong>MiniMind</strong><span>GitHub’dan gelen açık eğitim örneği</span></div>
          <span className="mini-tag">ÖNE ÇIKAN</span>
          <button className="round-arrow" aria-label="Eğitim araçlarını aç" onClick={() => onNavigate("trainers")}><Icon name="arrow" size={15} /></button>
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
  provider,
  setProvider,
  planReady,
  onCreatePlan,
  onBrowseTrainers,
}: {
  mode: TrainingMode;
  setMode: (mode: TrainingMode) => void;
  selectedModel: string;
  setSelectedModel: (id: string) => void;
  provider: "local" | "api";
  setProvider: (provider: "local" | "api") => void;
  planReady: boolean;
  onCreatePlan: () => void;
  onBrowseTrainers: () => void;
}) {
  const selected = models.find((model) => model.id === selectedModel) ?? models[0];
  return (
    <div className="content">
      <PageIntro eyebrow="TRAINING WORKSPACE" title="Eğitim akışını kur." description="Önce amacını seç. Morkbench, model boyutunu ve çalışma ortamını ona göre açıklar." />
      <div className="step-strip"><span className="step-current">01 <b>Yöntem</b></span><i /><span>02 <b>Model</b></span><i /><span>03 <b>Veri ve donanım</b></span><i /><span>04 <b>Gözden geçir</b></span></div>

      <div className="training-layout">
        <div className="training-main">
          <section className="form-section">
            <div className="form-heading"><span className="section-number">01</span><div><h2>Ne yapmak istiyorsun?</h2><p>Başlangıç akışı yöntemine göre şekillenir.</p></div></div>
            <div className="mode-grid">
              <ModeCard active={mode === "pretrain"} icon="spark" title="Sıfırdan eğit" description="Küçük bir dil modelini veriyle baştan eğit. Öğrenme ve deney için." onClick={() => setMode("pretrain")} />
              <ModeCard active={mode === "finetune"} icon="layers" title="Fine-tuning" description="Hazır bir modeli kendi örneklerinle uyarla. LoRA daha az kaynak kullanabilir." onClick={() => setMode("finetune")} />
            </div>
          </section>

          <section className="form-section model-section">
            <div className="form-heading"><span className="section-number">02</span><div><h2>Model boyutunu seç</h2><p>Parametre sayısı arttıkça kapasite ve kaynak ihtiyacı genellikle artar.</p></div></div>
            <div className="model-grid">
              {models.map((model) => (
                <button key={model.id} className={`model-card${selectedModel === model.id ? " selected" : ""}`} onClick={() => setSelectedModel(model.id)}>
                  <span className="model-card-top"><span className="model-size">{model.size}</span><span className={`radio${selectedModel === model.id ? " checked" : ""}`}>{selectedModel === model.id && <Icon name="check" size={11} />}</span></span>
                  <strong>{model.name}</strong>
                  <span className="model-description">{model.description}</span>
                  <span className="model-card-footer"><span>{model.note}</span><span>{model.level}</span></span>
                </button>
              ))}
            </div>
            <div className="helper-note"><Icon name="cpu" size={16} /><span><strong>Kesin donanım gereksinimi henüz hesaplanmıyor.</strong> RAM/VRAM; yöntem, veri, batch size, quantization ve araç sürümüne göre değişir.</span></div>
          </section>

          <section className="form-section provider-section">
            <div className="form-heading"><span className="section-number">03</span><div><h2>Nerede çalışsın?</h2><p>İşlem başlamadan önce sağlayıcı, maliyet ve veri akışını göstereceğiz.</p></div></div>
            <div className="provider-switch">
              <button className={provider === "local" ? "provider-option active" : "provider-option"} onClick={() => setProvider("local")}><span className="provider-icon"><Icon name="cpu" /></span><span><strong>Bu bilgisayarda</strong><small>Yerel donanımını kullan</small></span><span className="radio checked" /></button>
              <button className={provider === "api" ? "provider-option active" : "provider-option"} onClick={() => setProvider("api")}><span className="provider-icon cloud-icon">↗</span><span><strong>Bulut API</strong><small>Destekleyen sağlayıcılarda</small></span><span className={`radio${provider === "api" ? " checked" : ""}`} /></button>
            </div>
            <div className="inline-warning"><span>i</span><p>{provider === "local" ? "Yerel eğitim seçildi. Donanım algılama bağlanınca uyumluluk ve tahmini süre gösterilecek." : "API fine-tuning her modelde bulunmaz. Sağlayıcı desteği, olası ücretler ve gönderilecek veri onaydan önce açıklanacak."}</p></div>
          </section>
        </div>

        <aside className="plan-aside">
          <div className="plan-card">
            <span className="panel-kicker">PLAN ÖZETİ</span>
            <h3>{mode === "pretrain" ? "Sıfırdan eğitim" : "Fine-tuning"}</h3>
            <div className="plan-row"><span>Model</span><strong>{selected.size} · {selected.name}</strong></div>
            <div className="plan-row"><span>Çalışma alanı</span><strong>{provider === "local" ? "Yerel" : "API"}</strong></div>
            <div className="plan-divider" />
            <div className="plan-tip"><span className="tip-icon"><Icon name="spark" size={15} /></span><p>{mode === "pretrain" ? "Sıfırdan eğitim, fine-tuning’den çok daha fazla veri ve hesaplama isteyebilir. Donanımına göre uygunluk kontrolü sonraki aşamada eklenecek." : "Fine-tuning için LoRA gibi parametre-verimli seçenekleri değerlendirebilirsin; gereken bellek ayarlara ve temel modele bağlıdır."}</p></div>
            <button className="button button-dark plan-button" onClick={onCreatePlan}>Eğitim planı oluştur <span>→</span></button>
            {planReady && <p className="plan-confirmation" role="status">Taslak plan hazır. Eğitim başlatılmadı; çalıştırıcı entegrasyonu sonraki aşamada.</p>}
            <p className="plan-footnote">Plan oluşturmak henüz hiçbir kod veya model çalıştırmaz.</p>
          </div>
          <button className="aside-link" onClick={onBrowseTrainers}><span className="aside-link-icon"><Icon name="blocks" size={16} /></span><span><strong>Hazır eğitim aracı mı arıyorsun?</strong><small>GitHub araç kataloğunu keşfet</small></span><Icon name="arrow" size={14} /></button>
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

function KnowledgeBase({ files, onFiles }: { files: string[]; onFiles: (event: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="content">
      <PageIntro eyebrow="RETRIEVAL-AUGMENTED GENERATION" title="Bilgini modele bağla." description="RAG, modelin ağırlıklarını eğitmeden seçtiğin belgelerden ilgili parçaları bulup cevaplara kaynak ekler." />
      <div className="notice-bar"><span className="notice-icon"><Icon name="file" size={17} /></span><span><strong>Gizlilik notu.</strong> Bu prototip yalnızca seçtiğin dosya adlarını ekranda tutar; henüz dosya içeriğini okumaz veya yüklemez.</span><span className="notice-label">YEREL TASLAK</span></div>
      <section className="rag-panel">
        <div className="rag-panel-heading"><span className="rag-icon"><Icon name="database" size={20} /></span><div><h2>Kaynak belgeler</h2><p>İlk sürümde PDF, Markdown ve metin dosyaları hedefleniyor.</p></div></div>
        <label className="drop-zone">
          <input type="file" multiple accept=".pdf,.md,.txt,.docx" onChange={onFiles} />
          <span className="drop-plus"><Icon name="plus" size={21} /></span>
          <strong>Dosya seç veya buraya bırak</strong>
          <small>Belgeler bu prototipte işlenmez veya sunucuya gönderilmez.</small>
        </label>
        {files.length > 0 && <div className="file-list"><div className="file-list-title">{files.length} dosya seçildi</div>{files.map((file) => <div className="file-row" key={file}><Icon name="file" size={16} /><span>{file}</span><span className="file-state">Seçildi</span></div>)}</div>}
        <div className="rag-next-steps"><span className="panel-kicker">SONRAKİ ADIMLAR</span><div><span>01</span> Metni çıkar ve bölümlere ayır</div><div><span>02</span> Yerel embedding modeli veya API seç</div><div><span>03</span> Kaynaklı cevapları dene</div></div>
      </section>
    </div>
  );
}

function TrainerCatalog({ onUse }: { onUse: () => void }) {
  return (
    <div className="content">
      <PageIntro eyebrow="OPEN-SOURCE TRAINERS" title="Araç seç, süreci öğren." description="GitHub projelerini eğitim yöntemine göre keşfet. Kurulum ve çalıştırma öncesi kaynak, sürüm ve gereksinimleri incele." />
      <div className="catalog-safety"><span className="safety-shield">!</span><p><strong>Güvenli kurulum varsayılanı:</strong> Morkbench bir depoyu sessizce çalıştırmaz. Önce repo, sürüm, lisans ve bağımlılıkları gösterir; indirme ve çalıştırma için açık onay ister.</p></div>
      <div className="catalog-toolbar"><div><span className="filter-pill active">Tümü <b>02</b></span><span className="filter-pill">Sıfırdan eğitim</span><span className="filter-pill">Fine-tuning</span></div><span className="catalog-sort">Kaynak: GitHub</span></div>
      <div className="trainer-list">
        {trainers.map((trainer, index) => (
          <article className={`trainer-card${trainer.featured ? " featured" : ""}`} key={trainer.owner}>
            <div className="trainer-number">0{index + 1}</div>
            <div className="trainer-main">
              <div className="trainer-title-line"><h2>{trainer.name}</h2>{trainer.featured && <span className="featured-label">ÖNERİLEN BAŞLANGIÇ</span>}</div>
              <a className="repo-link" href={`https://github.com/${trainer.owner}`} target="_blank" rel="noreferrer">{trainer.owner} <Icon name="arrow" size={12} /></a>
              <p>{trainer.description}</p>
              <div className="trainer-tags">{trainer.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
            </div>
            <div className="trainer-actions">
              <span className="repo-source"><span className="source-dot" />GitHub kaynak</span>
              <button className="button button-outline" onClick={onUse}>Akışta kullan <span>→</span></button>
            </div>
          </article>
        ))}
      </div>
      <div className="catalog-footer"><Icon name="spark" size={16} /><span>Daha fazla araç eklendikçe desteklenen modeller, donanım profili ve sürüm bilgisi burada listelenecek.</span></div>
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
  const osNames: Record<string, string> = { linux: "Linux", macos: "macOS", windows: "Windows" };
  const memory = profile?.totalMemoryGib ?? null;
  const primaryGpu = profile?.gpus[0];
  const vram = primaryGpu?.totalMemoryGib ?? null;
  const workflowAdvice = !profile
    ? "Taramayı çalıştırınca bu bilgisayar için yaklaşık öneriler burada görünecek."
    : vram !== null && vram >= 16
      ? "Bulunan NVIDIA GPU, düşük bellekli fine-tuning denemeleri için umut verici. Model, yöntem ve boş VRAM'e göre ayrıca doğrulanmalı."
      : vram !== null && vram >= 8
        ? "Bulunan NVIDIA GPU, küçük quantized modeller ve sınırlı LoRA denemeleri için değerlendirilebilir. Büyük modelleri sıfırdan eğitmek için yeterli olduğu varsayılmamalı."
        : vram !== null
          ? "GPU belleği sınırlı görünüyor. RAG ve küçük quantized modeller daha uygun ilk denemeler; eğitimden önce çalışma-özel kontrol gerekli."
          : "CPU ve RAM bilgisi alındı ancak desteklenen GPU bilgisi yok. RAG ve küçük quantized inference değerlendirilebilir; fine-tuning ve eğitim için GPU uygunluğu henüz doğrulanamıyor.";

  return (
    <div className="content">
      <PageIntro
        eyebrow="LOCAL CAPABILITY CHECK"
        title="Bilgisayarın neyi kaldırır?"
        description="İşletim sistemi, işlemci ve bellek bilgilerini yerel olarak tara. Morkbench bulunan donanıma göre olası iş akışlarını açıklar; eğitim garantisi vermez."
        action={<button className="button button-dark" onClick={onScan} disabled={state === "scanning"}><Icon name="cpu" size={16} />{state === "scanning" ? "Taranıyor…" : profile ? "Yeniden tara" : "Donanımı tara"}</button>}
      />
      <div className="scan-privacy"><Icon name="check" size={15} /><span>Tarama bu bilgisayarda yapılır. Donanım bilgileri bir API’ye gönderilmez.</span></div>
      {state === "error" && <div className="scan-error" role="alert"><strong>Tarama tamamlanamadı.</strong><span>{error}</span><small>Masaüstü uygulamasını açıp tekrar dene.</small></div>}

      <div className="hardware-layout">
        <section className="hardware-panel">
          <div className="section-heading">
            <div><span className="panel-kicker">SİSTEM PROFİLİ</span><h2>{profile ? "Tespit edilen donanım" : "Henüz tarama yapılmadı"}</h2></div>
            {profile && <span className="scan-badge"><span className="source-dot" />TARAMA TAMAMLANDI</span>}
          </div>
          {profile ? (
            <div className="spec-grid">
              <Spec label="İŞLETİM SİSTEMİ" value={osNames[profile.operatingSystem] ?? profile.operatingSystem} detail={profile.architecture} />
              <Spec label="CPU İŞ PARÇACIĞI" value={`${profile.cpuThreads}`} detail="Mantıksal işlemci sayısı" />
              <Spec label="TOPLAM RAM" value={memory === null ? "Bilinmiyor" : `${memory.toFixed(1)} GiB`} detail={profile.availableMemoryGib === null ? "Kullanılabilir miktar alınamadı" : `${profile.availableMemoryGib.toFixed(1)} GiB kullanılabilir`} />
              <Spec label="DESTEKLENEN GPU" value={profile.gpus.length ? profile.gpus.map((gpu) => gpu.name).join(", ") : "Algılanmadı"} detail={profile.gpuScanNote} />
              {profile.gpus.map((gpu) => (
                <Spec key={gpu.name} label="GPU BELLEĞİ" value={gpu.totalMemoryGib === null ? "Bilinmiyor" : `${gpu.totalMemoryGib.toFixed(1)} GiB`} detail={gpu.availableMemoryGib === null ? "Boş bellek alınamadı" : `${gpu.availableMemoryGib.toFixed(1)} GiB şu an boş`} />
              ))}
            </div>
          ) : (
            <div className="hardware-empty"><span className="empty-chip"><Icon name="cpu" size={22} /></span><strong>Yerel taramayla başlayalım</strong><p>Donanım kontrolü, bu bilgisayarda çalışacak model akışlarını seçmene yardımcı olur.</p><button className="button button-outline" onClick={onScan} disabled={state === "scanning"}>{state === "scanning" ? "Taranıyor…" : "Şimdi tara"} <span>→</span></button></div>
          )}
        </section>

        <aside className="recommendation-card">
          <span className="panel-kicker">İLK DEĞERLENDİRME</span>
          <h2>{profile ? "Muhtemel kullanım alanları" : "Tarama neleri kontrol eder?"}</h2>
          {profile ? (
            <>
              <p className="recommendation-intro">{workflowAdvice}</p>
              <div className="recommendation-list">
                <Recommendation title="RAG" status="Düşük kaynakla denenebilir" kind="good" />
                <Recommendation title="Yerel inference" status={memory !== null && memory >= 8 ? "Küçük quantized modeller" : "Bellek bilgisi gerekli"} kind={memory !== null ? "neutral" : "unknown"} />
                <Recommendation title="Fine-tuning" status={vram !== null ? "Yöntem ve VRAM'e bağlı" : "GPU uygunluğu bilinmiyor"} kind={vram !== null ? "neutral" : "unknown"} />
                <Recommendation title="Sıfırdan eğitim" status="Küçük eğitim örneğiyle başla" kind="neutral" />
              </div>
            </>
          ) : (
            <div className="check-list">
              <div><span>01</span> CPU ve işletim sistemi</div>
              <div><span>02</span> Toplam ve kullanılabilir RAM</div>
              <div><span>03</span> NVIDIA GPU ve VRAM (varsa)</div>
              <div><span>04</span> Model akışlarına dair ihtiyatlı öneri</div>
            </div>
          )}
          <div className="caveat"><strong>Önemli:</strong> Parametre sayısı tek başına yeterli değildir. Quantization, batch size, context, veri seti ve eğitim yöntemi belleği ve süreyi değiştirir.</div>
        </aside>
      </div>
      <p className="hardware-footnote">GPU taraması şu an NVIDIA `nvidia-smi` aracıyla sınırlı. AMD, Intel ve Apple Silicon algılama eklenene kadar görünmeyen GPU’lar “yok” kabul edilmez.</p>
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
