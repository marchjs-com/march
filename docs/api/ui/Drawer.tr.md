`Drawer` ekranın bir kenarından kayarak gelen paneldir: yandan bir süzgeç paneli, bir ayrıntı bölmesi, bir gezinme
menüsü ya da telefonda alttan açılan bir sayfa. `Dialog`'daki gibi bir `open` sinyali verir ve `onClose` içinde
`false` yaparsın; çekmece, pencere çerçevesinin üstüne bir sayfanın ihtiyaç duyduklarını ekler: yazı yönünü izleyen
dört kenar, kenara doğru sürükleyince kapanma, alt sayfalar için durma yükseklikleri ("snap points"), sayfayı
kullanılabilir bırakan kipsiz mod ve panel belgeden ayrılmadan önce oynayan bir çıkış animasyonu.

## Ne zaman kullanılır

- Sayfayı yanda görünür tutması gereken ikincil içerik ya da form (süzgeçler, bir öğenin ayrıntıları, seçili öğenin
  ayarları): `side="end"` ile **Drawer**.
- Alttan gelen, belki birkaç yükseklikte duran telefon tarzı sayfa (haritanın yer listesi, bir müzik çalar):
  `side="bottom"` ve `snapPoints` ile **Drawer**.
- Kullanıcı sayfada çalışmaya devam ederken açık kalan panel (bir denetçi): `modal={false}`.
- Bir işleyiciden açılıp sonuç döndüren: **openDrawer()**.
- Odaklı bir iş ya da karar için ortada duran pencere: **Dialog**; bir düğmeye bağlı küçük panel: **Popover**.

## Nasıl çalışır

Drawer bir kez çalışır ve `open`'ı izler: doğru olunca panel, Dialog ile aynı çerçeveyle bir `Portal` içinde (kipliyse
`drawer`, değilse `popover` katmanında) kurulur; böylece odak içeri girer, Tab hapsedilir (yalnızca kipliyken), Escape
en üsttekini kapatır ve odak açan öğeye döner. `open` yanlış olunca çekmece önce kayarak çıkar (örtü de solar); panel
ancak bundan sonra kaldırılır ve sahibi temizlenir. Çıkış sırasında `open` yeniden doğru olursa geri kayar.

Hareket March'ın hareket motorunda çalışır ve yalnızca `transform`'u değiştirir, bu yüzden telefonda akıcıdır;
azaltılmış hareket tercihinde panel doğrudan belirir. Sürükleme dokunma, kalem ve fareyle çalışır: bırakınca panel en
yakın durma noktasına gider ve bırakma hızını hesaba katar (hızlı bir fiske kapatır). Bir düğme, bağlantı ya da alanda
başlayan sürükleme o denetime bırakılır; kayan içerikte başlayan sürükleme önce içeriği kaydırır, çekmeceyi ancak
içerik ucuna gelince taşır.

`side`, `size`, `modal` ve `snapPoints` çekmece açılırken okunur. `title`, `dismissable` ve `snap` canlı kalır. Alt
öğeler, Dialog'daki gibi her açılışta yeniden oluşturulur.

## Prop'lar

- `open` — boolean ya da sinyal / erişimci; doğruyken görünür. Kapanış önce animasyonla çıkar.
- `onClose` — Escape, örtüye tıklama, × ya da kenarı geçen bir sürüklemede çağrılır. Sinyalini burada `false` yap.
  `open`'ı doğru tutarsan sürüklenerek kapanan panel geri kayar.
- `side` — `"end"` (varsayılan), `"start"`, `"top"` ya da `"bottom"`. Start / end yazı yönünü izler (end İngilizcede
  sağ, Arapçada sol kenardır); `"left"` / `"right"` start / end'in eş adlarıdır.
- `size` — durma noktası yokken: `"sm"`, `"md"` (varsayılan), `"lg"`, `"full"`. Yan panellerde genişlik 20rem / 30rem /
  44rem / tam ekran. Üst ve alt panellerde içerik kadar yükseklik, en çok 30vh / 92vh / 96vh / 100vh; ötesinde tutma
  çubuğu ve baş yerinde kalırken gövde kayar.
- `snapPoints` — durma boyutları: ekranın kesri (`0.4`) ya da piksel (`320`). En büyüğü panelin boyutunu belirler ve
  içeriğin yüksekliğine indirilir; kısa bir sayfa içeriğinden uzun olmaz.
- `snap` — `snapPoints` içindeki sıra (varsayılan `0`, listedeki ilk nokta); koddan taşımak için sinyal ver.
  `onSnap(index)` panel başka bir noktada durunca çağrılır.
- `modal` — `true` (varsayılan): örtü, kaydırma kilidi, odak tuzağı, `aria-modal`. `false`: bunların hiçbiri; sayfa
  kullanılabilir kalır.
- `dragToClose` — `true` (varsayılan): kenara doğru sürüklemek kapatır. `dismissable` gerekir.
- `dismissable` — `false`: Escape, örtü, × ve sürükleme kapatmaz.
- `handle` — tutma çubuğu; üst / alt panellerde ve durma noktalarıyla varsayılan olarak `true`. Durma noktalarıyla
  noktalar arasında gezen bir düğmedir. Onsuz da baş kısmından sürüklenir. `handleLabel` o düğmeyi adlandırır
  (varsayılan "Resize panel").
- `motion` — `true` (varsayılan: 300 ms giriş, 220 ms çıkış, `easeOutCubic`), `false` (hemen görünür ve gider) ya da
  milisaniye ve `"easeOutBack"` gibi bir hareket motoru eğrisi adıyla `{ duration, exit, easing }`.
- `title`, `label`, `footer`, `closeButton`, `closeLabel`, `class` — Dialog'daki gibi.
- `target` — nerede açılacağı: en yakın `<OverlayScope>` (varsayılan), `"page"` ya da bir kapsam öğesi.

## Olaylar

`onClose()` ve `onSnap(index)`.

## Örnek

```tsx
import { For } from "march";
import { Drawer, Button, Toggle } from "march/ui";

function MapPlaces(props: { places: () => string[] }) {
  let $filters = false;
  let $sheet = 0;
  let $openNow = false;
  return <>
    <Button on:click={() => { $filters = true; }}>Filters</Button>
    {/* side panel with a footer; the page behind is locked while it is open */}
    <Drawer open={$filters} onClose={() => { $filters = false; }} title="Filters" size="sm"
      footer={<Button variant="primary" on:click={() => { $filters = false; }}>Show results</Button>}>
      <Toggle bind:value={$openNow} label="Open now" />
    </Drawer>
    {/* a non-modal bottom sheet with two heights; it cannot be dragged away */}
    <Drawer open={true} side="bottom" modal={false} dismissable={false} snapPoints={[0.25, 0.85]}
      snap={$sheet} onSnap={(i) => { $sheet = i; }} label="Places">
      <ul class="places">
        <For each={props.places}>{(name) => <li>{name()}</li>}</For>
      </ul>
    </Drawer>
  </>;
}
```

## Erişilebilirlik ve klavye

Panel `role="dialog"`'dur, `title` ya da `label` ile adlandırılır, `aria-modal` yalnızca kipliyken yazılır. Açılınca
odak içeri girer, kapanınca açan öğeye döner; Escape en üsttekini kapatır. Durma noktalarıyla tutma çubuğu bir
düğmedir: Enter ya da Boşluk sonraki noktaya geçer, böylece her boyuta işaretçi olmadan ulaşılır. × adı olan bir
düğmedir. Sayfa yalnızca kipli bir çekmece açıkken kaydırmaya kilitlenir.

## Sık yapılan hatalar

- Açıkken `side` ya da `size`'ı değiştirip panelin taşınmasını beklemek: açılırken okunurlar.
- `dragToClose` verip `dismissable={false}` yapmak: kapatılamayan bir çekmeceyi sürükleme de kapatamaz.
- Çekmecedeki durumun kapanınca korunacağını sanmak: içerik her açılışta yeniden kurulur.
- Kısa bir onay için durma noktalı alt sayfa kullanmak: `Dialog` (telefonda kendiliğinden alt sayfaya dönüşür) ya da
  `confirm()` daha basittir.
