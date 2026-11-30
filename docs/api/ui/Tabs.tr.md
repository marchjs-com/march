`Tabs`, bir alanı ekranda aynı yeri paylaşan birkaç görünüme böler: ayarlar sayfasında "Genel / Üyeler / Faturalama",
düzenleyicide "Kod / Önizleme", profilde "Özet / Etkinlik". Bir sekme düğmeleri şeridi ve altında etkin sekmenin
panelini çizer. DOM'da yalnız etkin panel bulunur: sekme değiştirmek eski paneli atar (etkileri ve dinleyicileri
temizlenir) ve yenisini kurar. Sekmeler ikon, sayı rozeti, "kaydedilmedi" noktası ve kapatma işareti taşıyabilir;
`query="tab"` etkin sekmeyi adreste tutar, böylece yenileme ya da paylaşılan bir bağlantı aynı sekmeyi açar.

## Ne zaman kullanılır

- Aynı konunun, arasında geçiş yapılan ve tek tek görünen eş görünümleri: **Tabs**.
- Başka bir şeyi süren bir sekme şeridi (bir yönlendirici çıkışı, bir grafik, bir yan görünüm): **TabList**.
- Düzenleyicinin yan görünümler için dikey ikon çubuğu: **ActivityBar**.
- Görünüm değil bir değer değiştiren iki-dört seçenek (Gün / Hafta / Ay): **Segmented** ya da **ButtonGroup**.
- Arka arkaya okunabilmesi gereken bölümler: tek sayfada başlıklar ya da **Accordion**.
- Bir işin sıralı aşamaları: **Steps** / **Stepper**.

## Nasıl çalışır

Tabs bir kez çalışır. Sekmeleri ya veri olarak (`tabs={[{ id, label, content }]}`) ya da `<Tab>` alt öğeleriyle
tanımlarsın; ikisi de aynı listeye dönüşür. Liste reaktiftir: `tabs` için bir erişimci ya da `.map()` ile üretilen
`<Tab>` alt öğeleri sekmeleri canlı ekleyip çıkarır; etiketler, rozetler, `disabled` ve `hidden` erişimci olabilir.

- **Hangi sekme etkin.** Etkin ve görünür bir sekmeyi gösteren ilk değer: adresteki `query` parametresi, `value`,
  bileşenin içinde en son seçilen sekme. Hiçbiri eşleşmezse ilk etkin sekme seçilir.
- **Denetimli ya da değil.** `value` yoksa etkin sekmeyi Tabs kendisi tutar. `value` varsa o id'yi gösterir, başka bir
  sekme seçilince `onChange(id)` / `setValue(id)` çağırır; `bind:value={$tab}` ikisini birden bağlar. Zaten etkin olan
  sekmeyi seçmek hiçbir şey çağırmaz.
- **Panel.** `content` bir düğüm ya da fonksiyondur. Fonksiyon, sekme etkin olunca panelin sahipliği içinde çağrılır;
  içindeki bir `query()` ya da etki tam sekme gösterildiği sürece yaşar.
- **URL.** `query="tab"` ve uygulamanın yönlendiricisiyle, sekme seçmek `?tab=id` yazar (`setQuery` ile) ve etkin
  sekmeye adres karar verir. Yönlendirici yoksa parametre başlangıçta bir kez okunur, yazılmaz.
- **Hareket.** Varsayılan olarak panel ilk göründüğünde bir kez yükselir. `"fade"`, `"rise"` ve `"slide"` her geçişte
  oynar (`slide` yeni sekmenin yanından gelir, RTL'de yansır); `(panel, dir)` fonksiyonu kendin canlandırmana izin
  verir (`dir` 1: sonraki bir sekme, -1: önceki). Azaltılmış hareket geçiş animasyonlarını atlar.

## Prop'lar

- `tabs` — `TabSpec[]` ya da erişimci: `{ id, label, content?, icon?, badge?, dirty?, closable?, title?, disabled?,
  hidden? }`. Verilmezse `<Tab>` alt öğeleri kullanılır.
- `value` — etkin id (değer ya da sinyal); `bind:value` çalışır.
- `onChange`, `setValue` — `(id) => void`; başka bir sekme seçilince çağrılır.
- `query` — etkin sekmeyi saklayan URL sorgu parametresinin adı.
- `label` — sekme listesinin erişilebilir adı.
- `variant` — `"line"` (varsayılan, altı çizili) ya da `"pill"` (yuvarlak bir anahtar, etkin sekme kabarık).
- `activation` — `"auto"` (varsayılan: ok tuşları seçer) ya da `"manual"` (oklar odağı taşır, Enter / Space seçer).
- `panel` — `false` yalnız sekme çubuğunu çizer; içeriği başka yerde gösterirsin.
- `actions` — çubuğun sonunda, sekme listesinin dışında içerik (bir "+" düğmesi, bir menü).
- `onClose` — `(id) => void`; kapatılabilir sekmenin × işareti ve Delete tuşu çağırır. Sekmeyi listenden sen çıkarırsın.
- `closeIcon` — kendi kapatma işaretin. `labels` — `{ close?, dirty? }`: × ipucu ve noktanın adı.
- `tabProps` — `(tab) => attributes`: her sekme düğmesine ek öznitelik ve olaylar (sürükleme, bağlam menüsü, sınıflar).
- `indicator` — `false` etkin sekmenin alt çizgisini kaldırır.
- `motion` — `"none"`, `"fade"`, `"rise"`, `"slide"` ya da `(panel, dir) => void`.
- `class` — köke eklenen sınıf. Vurgu rengi `m:color`'dan gelir.

## Örnek

```tsx
import { Tabs, Tab } from "march/ui";

function ProjectSettings(props: { pending: () => number }) {
  return <Tabs query="tab" label="Project settings" motion="slide">
    <Tab id="general" label="General"><GeneralForm /></Tab>
    {/* the badge follows the accessor; 0 hides it */}
    <Tab id="members" label="Members" badge={props.pending}><MemberList /></Tab>
    <Tab id="danger" label="Danger zone" title="Owners only"><DangerZone /></Tab>
  </Tabs>;
}

// data form, controlled, with closable editor tabs
function EditorTabs(props: { files: () => { path: string; changed: boolean }[]; close: (p: string) => void }) {
  let $active = "README.md";
  return <Tabs bind:value={$active} variant="pill" onClose={props.close}
    tabs={() => props.files().map((f) => ({
      id: f.path, label: f.path, dirty: f.changed, closable: true, content: () => <Editor path={f.path} />,
    }))} />;
}
```

## Erişilebilirlik ve klavye

Şerit, `label` ile adlandırılan ve `aria-selected` ile `aria-controls` taşıyan `tab` düğmelerinden oluşan bir
`tablist`'tir; panel etkin sekmeyle etiketlenmiş, odak alabilen bir `tabpanel`'dir, böylece Tab şeritten içeriğe geçer.
Tab sırasında yalnız etkin sekme bulunur. ← / → sekmeler arasında gezer (sağdan sola yazıda yansır), Home / End uçlara
atlar, odak başa sarar, devre dışı sekmeler atlanır. `activation="auto"` ile gezinmek seçer de; `"manual"` ile Enter ya
da Space'e bas. Kapatılabilir bir sekme Delete ile kapanır (`aria-keyshortcuts` ile duyurulur); × işaretinin kendisi
yardımcı teknolojilerden gizlenen bir fare kısayoludur, "kaydedilmedi" noktasının erişilebilir bir adı vardır.

## Sık yapılan hatalar

- `content`'e fonksiyon yerine ağır bir düğüm vermek: sekme hiç açılmasa da liste yazılırken kurulur.
  `content: () => <Heavy />` kullan.
- `value` verip `onChange`'te güncellememek: etkin sekme `value`'nun söylediğidir, tıklamalar bir şey yapmıyor gibi görünür.
- `onClose`'un sekmeyi kaldırmasını beklemek: yalnız isteği bildirir; girdiyi listenden çıkar.
- Durumu panelin içinde tutup geçişte korunmasını beklemek: panel atılır. Durumu dışarıda tut.
- Yönlendirici olmadan `query` kullanıp URL'nin değişmesini beklemek: yönlendirici yoksa yalnız başlangıçta okunur.
