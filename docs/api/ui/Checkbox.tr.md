`Checkbox` etiketiyle birlikte tek bir evet / hayır seçimidir: "Koşulları kabul ediyorum", "Beni hatırla", bir tablo
satırındaki seçim kutusu. Değeri bir boolean'dır. Gördüğün kutu çizilmiştir (tik çizilerek gelir, dolgu ortadan büyür,
basınca biraz küçülür); gerçek `<input type="checkbox">` ise klavye, yerel formlar ve ekran okuyucular için altta
durur. Beş görünüm yaygın tasarımları karşılar: `classic`, `soft`, `chip`, `card` ve `toggle`.

## Ne zaman kullanılır

- Form kaydedilince geçerli olan, bağımsız tek bir aç / kapa seçimi: **Checkbox**.
- Hemen uygulanan bir ayar (koyu tema, bildirimler açık): **Toggle** (aç / kapa anahtarı) daha doğru okunur.
- İstenen sayıda seçilebilen birden çok seçenek: **CheckboxGroup** (değeri bir dizidir).
- Birden çok seçenekten tam olarak biri: **RadioGroup**, **Segmented** ya da **ChoicePicker**.
- Bir listenin üstündeki "tümünü seç" kutusu: satırların yalnızca bir kısmı seçiliyken `indeterminate` ile Checkbox.

## Nasıl çalışır

Bileşen bir kez çalışır ve bir `<label>`'ı saran bir `<span>` döndürür; `<label>`'ın içinde girdi, çizilen kutu
(`aria-hidden`) ve etiket metni vardır. Hepsi `<label>` içinde olduğu için metne tıklamak da kutuyu değiştirir.

- `checked` değeri canlı izler; `indeterminate` özelliği `props.indeterminate`'i canlı izler.
- Değişiklikte yeni durum `bind:value` / `setValue` / `onChange` üzerinden yazılır, ardından girdi modele geri
  ayarlanır. Değeri sen denetliyorsan ve değişikliği reddedersen (sinyali güncellemezsen) kutu dönmez.
- `disabled` **ya da** `readonly` yerel girdiyi devre dışı yapar: salt okunur bir onay kutusu değiştirilemez ve odak
  almaz.
- `label`, alt öğe ve `hint` yoksa yalnızca kutu çizilir (`m-choice-bare`); tablo ya da ızgara hücresi içindir. Bu,
  bileşen oluşturulurken bir kez belirlenir.
- Boyut, şekil ve görünüm sınıflardır (`m-choice-<variant>`, `m-choice-<size>`, `m-shape-<shape>`); renkler renk
  belirtecinden gelir, `m:color="brand-green"` dolguyu ve tiki yeniden renklendirir.
- Hareket yalnızca dönüşüm ve çizgi kullanır; `prefers-reduced-motion` onu anlık yapar, `animate={false}` kapatır.

## Prop'lar

- `value` / `bind:value` — işaretliyken `true`. Varsayılan `false`.
- `label` — kutunun yanındaki metin ya da düğüm. `label` yoksa alt öğeler kullanılır.
- `hint` — etiketin altındaki küçük metin; `card` görünümünde kartın açıklamasıdır.
- `variant` — `"classic"` (varsayılan: yuvarlak köşeli kutu), `"soft"` (renkli zemin, renkli tik), `"chip"`
  (işaretlenince dolan hap), `"card"` (başlık, açıklama ve ikonlu büyük kart, köşede tik rozeti), `"toggle"` (açıkken
  dolan düğme).
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"`: kutu, iç boşluk ve yazı birlikte.
- `shape` — `"square"`, `"rounded"` ya da `"circle"`. Varsayılan `"rounded"` (chip'te `"circle"`); kart asla yuvarlak
  olmaz.
- `icon` — tik yerine çizilen `march/icons` ikonu; `card` görünümünde kartın ikonu da olur.
- `indeterminate` — tik yerine çizgi (karışık durum) gösterir. Değeri değiştirmez.
- `animate` — `false`: hareket yok.
- `onClick(e)` — değiştirici tuşlarıyla yerel tıklama (listede aralık seçimi için `e.shiftKey`).
- `tabIndex` — girdinin sekme sırası; odağı ok tuşlarıyla taşıyan bir ızgarada `-1`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `labelledby`, `onFocus`,
  `onBlur`, `class` — her denetimin aldığı prop'lar. Bir `Field` içinde id ve açıklama Field'dan gelir.

## Olaylar

Her değişimden sonra `onChange(checked)`, ham fare olayıyla `onClick(e)`, `onFocus` / `onBlur`.

## Örnek

```tsx
import { Checkbox } from "march/ui";
import { users } from "march/icons";

function Signup(props: { rows: { id: string }[] }) {
  let $terms = false;
  let $team = false;
  let $picked: string[] = [];
  const all = () => $picked.length === props.rows.length;
  return <form>
    <Checkbox bind:value={$terms} label="I have read the terms" required />
    {/* a card: title, description and an icon */}
    <Checkbox bind:value={$team} variant="card" label="Team plan" hint="Up to 10 people" icon={users} />
    {/* select-all box: the dash shows while only some rows are picked */}
    <Checkbox
      value={all()}
      indeterminate={$picked.length > 0 && !all()}
      aria-label="Select all rows"
      onChange={(on) => { $picked = on ? props.rows.map((r) => r.id) : []; }}
    />
  </form>;
}
```

## Erişilebilirlik ve klavye

`<label>` içindeki yerel bir onay kutusudur: Tab ona ulaşır, Boşluk değiştirir, etiket erişilebilir adıdır;
`indeterminate` ekran okuyucuların duyurduğu yerel karışık durumdur. Odak halkası görünen kutunun çevresine çizilir.
`invalid`, `aria-invalid` yazar. Görünür etiket yoksa `aria-label` ver; yoksa kutunun adı olmaz.

## Sık yapılan hatalar

- Değeri metin olarak okumak: değer boolean'dır, asla `"on"` değildir.
- Tıklamadan sonra `indeterminate`'in kendiliğinden `false` olmasını beklemek: o senindir; verinden yeniden hesapla.
- `bind:value` ya da `onChange` olmadan `value={$x}` ile bir sinyal verip tıklamaları izlemesini beklemek:
  `bind:value` kullan ya da sinyali `onChange` içinde güncelle.
- Sabit, işaretli ama yerel formla yine gönderilecek bir kutu için `readonly` kullanmak: `disabled` olur ve devre dışı
  girdi gönderilmez.
