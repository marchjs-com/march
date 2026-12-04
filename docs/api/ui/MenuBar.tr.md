`MenuBar`, masaüstü tarzı bir uygulamanın üstünde duran menü sırasıdır: Dosya, Düzen, Görüntü, Görünüm, Yardım. Her
menü bir girdi paneli açar; bir girdi de bir alt menü açabilir (Görüntü › Ayarlar › Düzeyler…), istediğin kadar
derin. Menüleri veri olarak tanımlarsın (`menus`); MenuBar çubuğu, panelleri, her girdiyi ve bir ARIA menü çubuğunun
bütün klavye ve ekran okuyucu davranışını çizer. Paneller Menu'nün kendi panelidir, bu yüzden bir girdi tıpkı bir
`Menu` girdisi gibi görünür ve davranır: etiket, simge, kısayol, onay işareti, devre dışı, gizli, tehlikeli ya da bir
`action()` nesnesi.

## Ne zaman kullanılır

- Konulara göre gruplanmış çok komutu olan bir düzenleyici ya da araç (fotoğraf düzenleyici, kod düzenleyici,
  hesap tablosu): **MenuBar**.
- Kısa bir komut listesi olan tek düğme: **Menu**.
- İmlecin altındaki şeye ait komutlar: **ContextMenu**.
- Bir sitenin sayfaları arasında gezinme: **NavMenu** ya da bağlantılardan oluşan bir üst çubuk; menü çubuğu
  sayfalar için değil, komutlar içindir.
- Herhangi bir komutu yazarak bulmak: çubuğun yanına bir komut paleti ekle; ikisi aynı komut listesini okuyabilir.

## Nasıl çalışır

MenuBar tek bir sinyal tutar: açık menünün sırası (ya da hiçbiri).

- **Çubuk**, görünen her menü için bir `Button` içeren `role="menubar"` bir sıradır (`hidden` menüler çıkarılır).
  Yalnızca biri Tab sırasındadır (gezici odak); ← ve → aralarında gezer, sağdan sola sayfalarda yönler aynalanır.
- **Açılış:** tıklama, ↓, Enter ya da Space menüyü ilk girdisinde açar, ↑ son girdisinde. Bir menü açıkken imleci
  başka bir çubuk düğmesinin üstüne getirmek, masaüstü menü çubuklarında olduğu gibi ona geçer.
- **Panel**, Menu'nün yüzen panelidir; çubuk düğmesinin altına yerleşir (yer yoksa ters yöne geçer). Girdileri her
  çizimde hesaplanır: `items` okunur; `hidden`, eksik `can` yetkisi ya da bir eylemin `visible(...args)` sonucu
  gizlediği girdiler çıkarılır.
- **Alt menüler:** `items` taşıyan bir girdi alt menü girdisidir (ok işaretli bir `ListRow`). Üstünde `hoverDelay`
  ms beklemek, → ya da Enter panelini yanında açar; ← ya da Escape onu yeniden kapatır ve odağı girdiye geri verir.
- **Seçmek** bir girdiyi bütün panelleri kapatır, odağı çubuğa geri verir, sonra `onSelect(...args)`'ı ya da eylemi
  çalıştırır. **Escape** her seferinde bir düzey kapatır; dışarıya basmak hepsini kapatır.
- **Erişim harfleri:** `mnemonics` açıkken Alt + menü etiketinin ilk harfi o menüyü açar.

## Prop'lar

- `menus` — zorunlu. Baştan sona menüler, liste ya da erişimci olarak: `{ label, items, id?, hidden? }`. `items`,
  Menu girdilerinden (`{ label, onSelect, icon, shortcut, checked, radio, disabled, hidden, danger, can, sub }`, bir
  `action()` ya da ayraç için `"-"`) ve alt menülerden `{ label, items, icon?, disabled?, hidden? }` oluşan bir liste
  (ya da erişimci). Etiketler ve bayraklar erişimci olabilir; böylece bir menü durumunu izler.
- `args` — her `onSelect`'e, eylemlere ve onların denetimlerine verilen argümanlar (liste ya da erişimci).
- `label` — çubuğun erişilebilir adı (varsayılan "Menu bar").
- `mnemonics` — Alt + ilk harf bir menüyü açar (varsayılan `true`).
- `hoverDelay` — üzerine gelinen alt menünün açılmasından önceki milisaniye (varsayılan `120`).
- `motion` — panellerin beliriş biçimi: `"scale"` (varsayılan), `"fade"`, `"rise"` ya da `"none"`; azaltılmış
  hareket tercihine uyulur.
- `size` — çubuk düğmeleri, `"sm"` (varsayılan) ya da `"md"`.
- `class` — kökteki `.m-menubar` sınıfına eklenenler; parçalar `.m-menubar-item`, `.m-menubar-panel`,
  `.m-menubar-sub`.

## Örnek

```tsx
import { MenuBar, action } from "march/ui";

let $rulers = true;
let $zoom = 1;
const exportAs = action("Dışa aktar…", (format: string) => saveAs(format), { key: "mod+shift+e" });

<MenuBar label="Düzenleyici menüsü" menus={[
  { label: "Dosya", items: [
    { label: "Yeni…", shortcut: "mod+n", onSelect: () => newDocument() },
    { label: "Aç…", shortcut: "mod+o", onSelect: () => openFile() },
    "-",
    // alt menü: kendi girdileri olan bir girdi
    { label: "Dışa aktar", items: [
      { label: "PNG", onSelect: () => exportAs.run("png") },
      { label: "JPEG", onSelect: () => exportAs.run("jpeg") },
    ] },
  ] },
  { label: "Görünüm", items: [
    // işaretli girdiler senin sinyalini izler; onSelect içinde değiştir
    { label: "Cetveller", checked: () => $rulers, onSelect: () => { $rulers = !$rulers; } },
    { label: "Yakınlaştır", shortcut: "mod+=", onSelect: () => { $zoom *= 2; } },
    { label: "Gerçek boyut", shortcut: "mod+1", disabled: () => $zoom === 1, onSelect: () => { $zoom = 1; } },
  ] },
]} />
```

Kısayollar yalnızca gösterilir: tuşların kendisini bir kısayol yöneticisiyle ya da bir `keydown` işleyicisiyle bağla.

## Erişilebilirlik ve klavye

Çubuk `role="menubar"` taşır ve adını `label`'dan alır; düğmeleri `aria-haspopup`, `aria-expanded` ve
`aria-controls` taşıyan `menuitem`'lardır. Bir panelde ↑ ↓ Home End etkin girdiler arasında gezer, Enter ya da Space
çalıştırır, → alt menüyü açar ve ← kapatır; üst düzey bir panelde ← → komşu menüye geçer. İşaretli girdiler
`aria-checked` taşıyan `menuitemcheckbox` / `menuitemradio`'dur; ayraçlar `role="separator"`'dır.

## Sık yapılan hatalar

- Kısayol metninin tuşu bağlamasını beklemek: `shortcut` bir etikettir; tuşu kendin kaydet.
- MenuBar'a tek bir menü koymak: tek menü bir `Menu` düğmesidir.
- `checked`'i MenuBar'ın değiştirmesini beklemek: yalnızca erişimcini yansıtır; sinyalini `onSelect` içinde değiştir.
- Çok derin alt menüler: iki düzey rahat kullanılır, fazlası imleçle yorar; uzun ayarlar için bir iletişim kutusu
  daha iyidir.
