`TabList`, tek başına sekme şerididir: doğru rolleri, gezinen klavye odağı ve seçili bir sekmesi olan bir sekme
düğmeleri satırı (ya da sütunu), ama paneli yok. Sekmeler hemen altlarındaki bir paneli değil başka bir şeyi
belirliyorsa kullan: bir çıkışın hangi rotayı gösterdiği, bir grafiğin hangi seriyi çizdiği, bir düzenleyicinin hangi
yan görünümü açtığı. **Tabs**, `TabList` artı bir paneldir; **ActivityBar** da onun üzerine kuruludur, bu yüzden üçü de
klavyede aynı davranır.

## Ne zaman kullanılır

- İçeriğini başka bir yerde kendin çizdiğin bir şeridi sürmek: **TabList**.
- Panelleri senin yerine yönetilen sekmeler (aynı anda tek canlı panel, URL eşlemesi, hareket): **Tabs**.
- Katlama, rozet ve kayan göstergesi olan düzenleyici ikon çubuğu: **ActivityBar**.
- Bir sitenin ilgisiz sayfaları arasındaki ana menü: bir `<nav>` içinde yönlendirici **Link**'leri ya da **NavMenu**.

## Nasıl çalışır

TabList bir kez çalışır ve her girdi için bir `<button role="tab">` taşıyan bir `<div role="tablist">` çizer. Durum
tutmaz: `value`'yu seçili gösterir, bir sekme tıklanınca ya da klavyeyle seçilince `onSelect(id)` çağırır. id'yi bir
sinyalde sen tutarsın.

- `tabs` dizi ya da erişimci olabilir; `hidden`'ı doğru olan girdiler dışarıda kalır, liste değişince yeniden çizilir.
  Etiketler, rozetler, `disabled`, `title`, `dirty` ve `closable` erişimci olabilir ve yerinde güncellenir.
- `value` hiçbir sekmeyle eşleşmezse Tab durağı ilk etkin sekme olur; şerit ulaşılabilir kalır.
- `orientation` (varsayılan `"horizontal"`) hangi ok tuşlarının çalıştığını belirler ve verildiğinde
  `aria-orientation` yazar.
- `activation="auto"` (varsayılan) oklar ilerledikçe `onSelect` çağırır; `"manual"` yalnız odağı taşır.
- `tabId(id)` her düğmenin DOM id'sini belirler (varsayılan: üretilir); `controls` her sekmeye `aria-controls` yazar,
  böylece panelin etkin sekmenin id'siyle `aria-labelledby` kullanabilir.
- `wrap(button, tab)` her düğmeyi sarmana izin verir (ActivityBar çevresine bir `Tooltip` koyar); `tabProps(tab)` her
  düğmeye öznitelik ve olay ekler (sürükleme tutamacının `onPointerdown`'ı, `onContextmenu`, `data-*`, sınıflar).
- `variant="none"` hazır görünümü kaldırır (`m-tabs-bar` / `m-tab` sınıfları yok); tamamen kendin biçimlersin.
- `children` şeridin içine, sekmelerden önce konur (ActivityBar'ın kayan göstergesi).

## Prop'lar

- `tabs` — `{ id, label, icon?, badge?, dirty?, closable?, title?, disabled?, hidden? }[]` ya da erişimci. Zorunlu.
- `value` — seçili id (değer ya da erişimci). Zorunlu.
- `onSelect` — `(id) => void`, bir sekme seçildi. Zorunlu.
- `orientation` — `"horizontal"` (varsayılan) ya da `"vertical"`; sinyal alabilir.
- `activation` — `"auto"` (varsayılan) ya da `"manual"`.
- `label` — tablist'in erişilebilir adı.
- `variant` — `"line"` (varsayılan), `"pill"` ya da `"none"` (görünüm yok).
- `controls` — sekmelerin denetlediği öğenin id'si.
- `tabId` — `(id) => string`, bir sekme düğmesinin DOM id'si.
- `wrap` — `(button, tab) => node`, her sekme düğmesini sarar.
- `tabProps` — `(tab) => attributes`, sekme başına ek öznitelik ve olaylar.
- `onClose`, `closeIcon`, `labels` — Tabs'taki gibi: kapatılabilir sekmelerin × işareti ve Delete `onClose(id)` çağırır.
- `children` — şeridin içinde, sekmelerden önce içerik.
- `class` — şeride eklenen sınıf.

## Örnek

```tsx
import { TabList } from "march/ui";
import { navigate, path } from "march/router";

// the tabs choose a route; the page below is the router's Outlet
function ReportTabs() {
  const current = () => path().split("/")[2] ?? "overview";
  return <TabList
    label="Report sections"
    value={current}
    onSelect={(id) => navigate(`/reports/${id}`)}
    activation="manual"   // arrows only move focus: no navigation per key press
    tabs={[
      { id: "overview", label: "Overview" },
      { id: "revenue", label: "Revenue" },
      { id: "churn", label: "Churn", title: "Updated nightly" },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

`role="tablist"` (`label` ile adlandırılır); `aria-selected` ve verildiyse `aria-controls` taşıyan `role="tab"`
düğmeleri. Tek Tab durağı vardır: seçili sekme. ← / → (dikeyde ↑ / ↓; sağdan sola yazıda yansır) odağı taşır, Home /
End uçlara atlar, odak başa sarar, devre dışı sekmeler atlanır. Enter ya da Space seçer (`activation="manual"` ile
gerekir). Delete kapatılabilir bir sekmeyi kapatır. Panel olmadığı için, çizdiğin içerik gerçekten sekmelerin
paneliyse ona `role="tabpanel"` ve `aria-labelledby`'yi kendin ver.

## Sık yapılan hatalar

- Seçmek pahalıyken (gezinme, bir istek) `activation="auto"` kullanmak: her ok basışı seçer. `"manual"` kullan.
- `onSelect` içinde `value`'yu güncellememek: şerit `value`'yu gösterir, seçim yerinden oynamaz.
- `value`'yu gizlenmiş ya da kaldırılmış bir sekmede bırakmak: hiçbir şey seçili görünmez (ilk etkin sekme yalnız Tab
  durağı olur). Etkin girdiyi kaldırınca `value`'yu da taşı.
- `label` içine etkileşimli içerik koymak: sekme bir düğmedir; içinde düğme ya da bağlantı geçersizdir. Olaylar için
  `tabProps`, kapatma işareti için `closable` kullan.
