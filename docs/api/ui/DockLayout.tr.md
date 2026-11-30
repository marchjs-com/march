`DockLayout`, IDE tarzı bir çalışma alanıdır: birkaç **panel** (dosya ağacı, editör, konsol, denetçi) yeniden
boyutlandırılabilen ve kullanıcının düzenleyebildiği alanlara dizilir. Paneller **sekme gruplarında** durur; gruplar
satır ve sütunlara yerleşir. Kullanıcı bir sekmeyi grubun kenarına sürükleyerek böler, ortasına ya da sekmeler arasına
bırakarak gruba katar, tüm alanın dış kenarına bırakarak oraya yerleştirir. Bir grubu kapatmak onu atmaz: ince bir
**şeride** katlanır ve açılınca eski boyutuna döner. Düzen düz JSON'dur; kaydedilir, geri yüklenir, paylaşılır.

## Ne zaman kullanılır

Kullanıcının düzenin sahibi olduğu araçlarda: editörler, kontrol paneli oluşturucular, yönetim konsolları. Sabit iki bölmeli
yerleşim için `Splitter`, düz sekmeler için `Tabs` kullan. DOM olmadan düzeni değiştirmek istediğinde
(test, sunucu, kendi arayüzün) `march/app-ui` içindeki ağaç fonksiyonlarını (`movePanel`, `collapseGroup`, ...) kullan.

## Nasıl çalışır

`panels` verirsin: her birinin `id`, `title` ve `content` fonksiyonu vardır. **`content` bir kez çalışır** ve sonucu
saklanır: bir panel sürüklense, katlansa ya da gizlense DOM'da yer değiştirmez, yalnızca yeni konum ve boyut alır; bu
yüzden iframe oynamaya, editör imleci yerinde durmaya devam eder. Gizli panel (katlanmış, arka sekme, başka grup
büyütülmüş) son boyutunu korur ve `visibility` ile `inert` ile gizlenir.

Düzen bir ağaçtır (`DockTree`): ağırlıklı bölmeler (`row`/`col`) ve yapraklarda sekme grupları. Başlangıç düzeni şu
sırayla seçilir: kaydedilmiş düzen (`persist`), yoksa `preset` (ya da `presets`'in ilki), yoksa `layout`, yoksa ilk panel
ve diğerleri kendi `place` yerinde. Her değişiklik `march/app-ui` içindeki saf fonksiyonlardan geçer; sonra bileşen kutusunu
ölçer (`computeRects`) ve grupları, şeritleri, ayırıcıları konumlar. `panels` fonksiyon olabilir: sonradan eklenen panel
`place` yerine gider, çıkarılan ağaçtan ayrılır.

`narrow` pikselin (varsayılan 560) altında çalışma alanı sürüklemesiz tek sekme grubu olur; `narrowTabs="bottom"` sekmeleri
başparmak erişimine alır. Dokunmatik ekranda şerit ve boşluklar büyür. Kısa kayma animasyonu azaltılmış harekete uyar.

## Prop'lar

- `panels` (zorunlu): `DockPanel[]` ya da fonksiyon. `DockPanel`: `id`, `title`, `content`; isteğe bağlı `icon`, `min:
  [w, h]` (px, varsayılan `[120, 80]`), `place`, `closable`, `badge`, `dirty` (sekmede nokta), `disabled`, `onShow`.
  `place` `{ near, zone, size, collapsed }` biçimindedir: kaydedilmiş düzenin tanımadığı panelin gideceği yer.
- `presets`: `{ ad: { title, tree } }`; ağaçlar `row`, `col`, `tabs` ile kurulur. `preset` varsayılan olanın adıdır.
- `layout`: hazır düzen yokken varsayılan ağaç.
- `persist` ve `storage`: düzen `<persist>:layout`, adlandırılmış düzenler `<persist>:saved` altında saklanır; `storage`
  eşzamanlı ya da eşzamansız `{ get, set }`, varsayılan `localStorage`.
- `actions`: grup düğmeleri: `true` (varsayılan), `false` ya da `"menu" | "maximize" | "collapse"` alt kümesi.
- `narrow`, `narrowTabs`, `motion`, `icons`, `labels`, `label`, `id`, `class`: boyut, görünüm, kendi metinlerin, erişilebilir ad.
- `commands`: komut id öneki (varsayılan `"dock"`); `false` hiç komut kaydetmez. Kaydedilenler: Reset layout, Open all
  panels, her hazır düzen için bir komut.
- `api`, `onChange`, `onClose`: aşağıda.

## Olaylar

- `onChange(layout)` her değişiklikten sonra yeni `DockTree` ile çalışır (dar kipte çalışmaz).
- `onClose(id)` `closable` bir sekmenin kapatma işareti kullanılınca çalışır. Paneli orada `panels` içinden çıkar;
  tutmak için `false` döndür. Elle işlemezsen hiçbir şey kaldırılmaz.
- Panelin `onShow`'u görünür olunca çalışır.
- `api(a)` bir kez `DockApi` ile çağrılır: `layout()` (reaktif), `open`, `focus`, `collapse`, `close`,
  `toggleMaximize`, `focusMode`/`unfocus`, `preset`, `reset`, `expandAll`, `isOpen`, `load`, `layoutMenu()`.

## Örnek

```tsx
import { DockLayout, row, col, tabs, type DockApi } from "march/ui";

let $dirty = false;
let dock: DockApi | undefined;

const panels = [
  { id: "files", title: "Files", min: [160, 120], content: () => <FileTree /> },
  { id: "editor", title: "main.ts", dirty: () => $dirty, content: () => <Editor on:change={() => ($dirty = true)} /> },
  { id: "console", title: "Console", content: () => <Console /> },
];

export const Workbench = () => (
  <DockLayout
    panels={panels}
    presets={{
      main: { title: "Main", tree: () => row([0.25, tabs("files")], [0.75, col([0.7, tabs("editor")], [0.3, tabs("console")])]) },
    }}
    persist="workbench"
    api={(a) => (dock = a)}
    onChange={(tree) => console.log("layout changed", tree.root.t)}
  />
);

// Elsewhere: <Button on:click={() => dock?.open("console")}>Show console</Button>
```

## Erişilebilirlik ve klavye

Kök, "Workspace" adlı (`label`) bir `group`'tur. Her grup bir sekme listesi taşır; paneller sekmesinin adını alan
`tabpanel`'dir. Ayırıcılar değeri ve adı olan separator'dır. Şeritler panelini açan düğmelerdir.
Oklar, Home ve End sekmeler arasında gezer; Ctrl+Shift+Sol/Sağ sekmeyi grubunda taşır; Delete kapatılabilir sekmeyi
kapatır; Shift+F10 ya da Menü tuşu panel menüsünü açar (taşı, kenara yerleştir, gruba katıl, katla, doldur, sıfırla).
Ayırıcıda oklar boyutlandırır (Shift: dört adım), Enter ya da çift tık eşitler. Sürüklenen ayırıcı, 10 px içindeki başka
ayırıcının çizgisine yapışır. Her fare işleminin bir klavye ya da menü yolu vardır.

## Sık yapılan hatalar

- `content` içinde reaktif durumu okuyup yeniden kurulmasını beklemek: `content` bir kez çalışır, içinde sinyal kullan.
- `persist` vermeyip düzenin yenilemeden sonra kalmasını beklemek.
- `onClose` içinde kapatılan paneli `panels`'ten çıkarmamak: sekme kalır.
- Köke yükseklik vermemek: çalışma alanı ebeveynini doldurur, ebeveynin bir boyutu olmalıdır.
- Panel `id`'sini bir hazır düzenin `tabs(...)` çağrısına yazmayı unutmak; bilinmeyen id'ler atılır, eksikler `place` yerine gider.
