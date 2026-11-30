`BottomNav`, telefon boyutundaki bir uygulamanın altındaki sekme çubuğudur: üç ila beş hedef ("Ana sayfa", "Ara",
"Gelen kutusu", "Profil") her zaman başparmağın altında durur. Sekme listesini ve etkin olanın id'sini verirsin; çubuğu
çizer, etkin sekmeye renkli bir kabarcık kaydırır, ikonu zıplatır, sayı ya da nokta rozetleri gösterir ve istersen
ortada, küçük bir eylem menüsü (yeni gönderi, hikâye, canlı yayın…) açabilen yükseltilmiş yuvarlak bir **Create**
düğmesi ekler.

## Ne zaman kullanılır

- Mobil ya da dar bir düzenin ana gezinmesi, yani kişinin birkaç üst düzey alan arasında geçtiği yer: **BottomNav**.
- Çok sayıda öğe, iç içe bölümler ya da geniş ekran: yan menü ya da üstte bir **Tabs** çubuğu daha iyi ölçeklenir.
- Tek bir sayfanın içindeki panelleri değiştirmek (Ayrıntılar / Etkinlik / Dosyalar): BottomNav değil, **Tabs**.
- İçeriğin üstünde yüzen tek bir ana eylem: `shape="pill"` ile bir **Button**; BottomNav'ın Create yuvasını yalnız
  eylem çubuğun parçasıysa kullan.

## Nasıl çalışır

`BottomNav` bir kez çalışır ve bir `<nav>` döndürür. Sekme listesi (`items`) bir kez okunur; o yüzden çizmeden önce
hazırla. Değişebilen şeyler (`value`, etiketler, rozetler, `variant`, `tint`, `labels`, `bubble`, `motion`) düz değer
**ya da** erişimci / sinyal alır ve yerinde güncellenir.

- Çubuk, eşit genişlikte yuvalardan oluşan tek bir satırdır. Her öğe bir `<button>`, `href`'i varsa `<a href>` olur.
  Etkin olmayan bir sekmeye tıklamak `onChange(id)` çağırır; etkin sekmeye tıklamak bir şey yapmaz. `href` ile birlikte
  `onChange` varsa düz tıklamayı sen yönetirsin (`preventDefault`); Ctrl / Cmd / Shift tıklaması tarayıcının "yeni
  sekmede aç" davranışını korur.
- `value` etkin sekmeyi işaretler: `aria-current="page"`, `is-active` sınıfı ve kabarcık. Hiçbir öğe `value` ile
  eşleşmezse (ya da `null` ise) etkin sekme olmaz ve kabarcık gizlenir.
- Kabarcık, sekmelerin arkasındaki tek bir öğedir. `value` değişince yeni yuvaya taşınır ve hareket motoru aradaki
  farkı oynatır (hafif aşan bir FLIP kayması); yeni ikon zıplar. `motion={false}` hepsini atlar.
- `tint="brand"` (varsayılan) ile her sekmenin kendi rengi vardır: `item.color` ya da sırayla dört HADİ rengi.
  `tint="accent"` hepsine temanın vurgu rengini verir.
- Ortadaki düğme: `onCreate` ve/veya `createActions` ver. Düğme `floor(items.length / 2)` konumuna oturur; dört sekmede
  tam ortadadır. Etrafında bir halka döner: `ring` renklerinden (varsayılan `HADI_RING`) oluşan konik bir degrade,
  12 saniyede bir tur atar. Halka süstür; azaltılmış harekette ya da `motion={false}` iken sabit kalır.
- `createActions` varsa Create'e basınca bir menü açılır (`createMenu`: `"fan"` yay üzerinde yuvarlak düğmeler,
  `"stack"` düğmenin üstünde hap şeklinde satırlar, `"sheet"` alttan yükselen liste). Eylem seçilince önce kendi
  `run()`'ı, sonra `onAction(id)` çalışır. `onCreate` de verdiysen uzun basış (yaklaşık yarım saniye) `onCreate`'i
  doğrudan çalıştırır: "varsayılan eylem" hareketi. Eylem yoksa basış düğmeyi döndürür ve `onCreate`'i çağırır.

## Prop'lar

- `items` — sekmeler. Her biri: `id` (zorunlu, benzersiz), `label` (metin ya da erişimci), `icon`, `activeIcon`
  (etkinken ikon; varsayılan `icon`), `badge` (sayı: 0'da gizlenir, 100 ve üstü "99+"), `dot` (sayı yerine kırmızı
  nokta), `color` (kabarcık için renk token'ı), `href` (bağlantı olarak çiz).
- `value` — etkin sekmenin id'si; zorunlu, sinyal olabilir.
- `onChange` — seçilen sekmenin id'siyle çağrılır.
- `onCreate` — Create düğmesini gösterir; basış (`createActions` varsa uzun basış) için işleyicidir.
- `createActions` — menünün eylemleri: `{ id, label, icon?, desc?, color?, badge?, disabled?, hidden?, run? }`.
  Erişimci olabilir; liste canlı kalır.
- `createMenu` — `"fan"` (varsayılan), `"stack"` ya da `"sheet"`.
- `createTitle` — menünün adı ve sheet başlığı; `false` görünür başlığı kaldırır.
- `createHandle` — sheet görünümünün tutamacı; varsayılan `true`.
- `onAction` — seçilen eylemin id'siyle, kendi `run`'ından sonra çağrılır.
- `createLabel` / `createIcon` — erişilebilir ad (varsayılan "Create", çevrilir) ve ikon (varsayılan artı).
- `ring` — halka renkleri: renk token'ları (`"brand-orange"`, `"primary"`) ya da herhangi bir CSS rengi; `false`
  halkayı gizler. Bir kez okunur.
- `bubble` — `false` kabarcığı kaldırır; etkin sekme yalnız rengiyle belli olur.
- `motion` — `false` her şeyi anında değiştirir.
- `labels` — `false` ikonların altındaki metni gizler (etiket erişilebilir ad olarak kalır).
- `variant` — `"floating"` (varsayılan: çevresinde boşluk olan yuvarlak çubuk) ya da `"flat"` (kenardan kenara).
- `tint` — `"brand"` (varsayılan) ya da `"accent"`.
- `label` — gezinme bölgesinin adı (varsayılan "Main", çevrilir).
- `class` — `<nav>`'a eklenen sınıflar.

## Örnek

```tsx
import { BottomNav } from "march/ui";
import { home, search, bell, user } from "march/icons";

export function AppShell() {
  let $tab = "home";
  let $unread = 3;

  const tabs = [
    { id: "home", label: "Ana sayfa", icon: home },
    { id: "search", label: "Ara", icon: search },
    { id: "inbox", label: "Gelen kutusu", icon: bell, badge: () => $unread },
    { id: "me", label: "Profil", icon: user, dot: () => true },
  ];

  // The Create menu: shown as a fan of round buttons around the middle button
  const actions = [
    { id: "post", label: "Yeni gönderi", run: () => openComposer("post") },
    { id: "story", label: "Hikâye", run: () => openComposer("story") },
  ];

  return (
    <BottomNav
      items={tabs}
      value={$tab}
      onChange={(id) => ($tab = id)}
      createActions={actions}
      onCreate={() => openComposer("post")} // long press runs this directly
    />
  );
}
```

## Erişilebilirlik ve klavye

Çubuk, adını `label`'dan alan bir `<nav>` bölgesidir. Sekmeler gerçek düğme ya da bağlantıdır; Tab ile gelinir, Enter /
Boşluk ile etkinleştirilir; etkin olanda `aria-current="page"` vardır. Her sekmenin `aria-label`'ı kendi `label`'ıdır;
görünür metni gizlesen de ekran okuyucu okur. Create düğmesinde eylem varken `aria-haspopup="menu"` ve `aria-expanded`
bulunur.

## Sık yapılan hatalar

- `onChange={(id) => $tab = id}` yazıp `value="home"` gibi sabit vermek: kabarcık hiç kıpırdamaz. Sinyali ver.
- Sekmeleri sonradan diziye ekleyerek artırmak: `items` bir kez okunur. Yeni bir BottomNav kur; canlı değişim için
  rozet ya da `hidden` eylemleri kullan.
- Uzun basışın `onCreate` olmadan çalışmasını beklemek: ikisi birlikte gerekir (`createActions` ve `onCreate`).
- Beşten fazla sekme: yuvalar daralır; çok dar çubuklar etiketleri gizler.
