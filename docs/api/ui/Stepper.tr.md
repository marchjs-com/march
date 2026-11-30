`Stepper`, kullanıcıyı bir işin aşamalarından geçirir — ödeme (Sepet › Adres › Ödeme) ya da bir kurulum akışı gibi —
ve geçerli aşamanın içeriğini altında gösterir. Üstte bir **Steps** çubuğu, geçerli adım için bir panel ve "2 / 4"
sayaçlı Back / Next düğmeleri çizer. Onu ayıran hareketidir: yumuşak bir vurgu eski adımdan yeni adıma uzanıp orada
yerleşir; eski panel bulanıklaşıp kayarak giderken yenisi gidilen yönden gelir, çerçevenin yüksekliği de yeni içeriğe
yumuşakça uyar.

## Ne zaman kullanılır

- Her aşamanın kendi içeriği olan, ileri geri gidilen çok aşamalı bir akış: **Stepper**.
- Yalnız ilerleme çubuğu, içerik başka yerde yönetiliyorsa: **Steps**.
- Next'ten önce doğrulama yapan, adımlara bölünmüş bir form: **Wizard** (Steps üzerine kurulu) ya da `onSelect`'i
  formunu denetleyen bir Stepper.
- Sırası olmayan, serbestçe geçilen bağımsız bölümler: **Tabs**.

## Nasıl çalışır

Stepper bir kez çalışır. Geçerli adım senin sinyalinde yaşar: `current`'ı (0'dan başlar) okur, bir adıma tıklanınca ya
da Back / Next'e basılınca geçerli aralığa sıkıştırılmış `i` ile `onSelect(i)`'yi çağırır. Sinyali sen değiştirirsin;
vurgu ve panel onu izler.

- **Adım çubuğu.** `steps` dizisi içerideki bir `Steps`'e geçer (`doneIcon`, `renderDot`, `connector` ve `vertical`
  ile). Geçerli adımdan öncekiler onay işareti gösterir, geçerli olan işaretlenir. `onSelect` varsa her adım bir
  düğmedir. Dizi bir kez okunur: adım sayısı bileşen yaşadıkça sabittir.
- **Paneller.** `panels` ya bir dizi (adım başına bir girdi) ya da `(i) => content` fonksiyonudur; `i` adımı her geçerli
  olduğunda o adımın girdisi okunur ve yeni bir bölmeye konur. Kullanıcının yazdıklarını panellerin dışında, sinyallerde
  (ya da bir form nesnesinde) tut; Back'e basınca yeniden görünsün.
- **Hareket.** Değişiklikte vurgu iki noktanın üstüne uzanır ve yenisine yerleşir (560 ms); eski panel geçmişe doğru
  çıkar, yenisi gelecekten girer (sağdan sola yazıda yansır); çerçevenin yüksekliği canlanır. `morph={false}` ya da
  azaltılmış hareket anında geçer.
- **Gezinme.** `panels` ile `onSelect` birlikte verilince Back / Next varsayılan olarak görünür (`nav` ile zorlanabilir).
  Back ilk adımda devre dışıdır. Son adımda Next, `finishLabel`'a ("Finish") dönüşür ve `onFinish`'i çağırır.
- **Dikey.** `vertical` (canlı) adımları panelin yanında bir sütuna koyar; dar bir kapsayıcıda yeniden üst üste dizilir.

## Prop'lar

- `steps` — `{ title, description?, icon? }[]`. Zorunlu.
- `current` — geçerli adım, 0'dan başlar (sayı ya da erişimci). Zorunlu.
- `onSelect` — `(i) => void`: adıma tıklama ya da Back / Next.
- `panels` — `unknown[]` ya da `(i) => unknown`, adım başına içerik.
- `nav` — Back / Next'i gösterir. Varsayılan: `panels` ve `onSelect` birlikte verildiğinde.
- `finishLabel` — son adımın düğme metni. Varsayılan "Finish".
- `onFinish` — o düğme çağırır.
- `vertical` — adımlar panelin yanında bir sütunda (boolean ya da erişimci). Varsayılan `false`.
- `morph` — `false` hareketsiz geçer. Varsayılan `true`.
- `highlight` — `false` sıvı vurguyu kaldırır. Varsayılan `true`.
- `counter` — düğmeler arasındaki "2 / 4" metni: `true` (varsayılan), `false` ya da `(i, n) => content`.
- `labels` — `{ back?, next?, step?(i, n) }`: düğme metinleri ve panelin erişilebilir adı (varsayılan "Step n of m").
- `doneIcon`, `renderDot`, `connector` — içerideki Steps'e geçer (bkz. Steps).
- `class` — köke eklenen sınıf. Vurgu rengi `m:color`'dan gelir.

## Örnek

```tsx
import { Stepper } from "march/ui";

function Checkout(props: { submit: () => Promise<void> }) {
  let $step = 0;
  return <Stepper
    steps={[{ title: "Cart" }, { title: "Address", description: "Where to ship" }, { title: "Payment" }]}
    current={$step}
    onSelect={(i) => { if (i <= $step + 1) $step = i; }}   // no skipping ahead of the next step
    // read each time the step becomes current; form values live in the parent
    panels={(i) => (i === 0 ? <CartReview /> : i === 1 ? <AddressForm /> : <PaymentForm />)}
    finishLabel="Place order"
    onFinish={props.submit}
    labels={{ back: "Back", next: "Continue" }}
  />;
}
```

## Erişilebilirlik ve klavye

Adımlar sıralı bir listedir; geçerli olan `aria-current="step"` taşır, `onSelect` varsa her adım yerel bir düğmedir.
Panel çerçevesi "Step n of m" (ya da `labels.step`) adlı bir `region` ve nazik bir canlı bölgedir; ekran okuyucu
değişikliği duyar. Giden panel solarken `aria-hidden`'dır. Back ve Next, `aria-controls` ile panele bağlı
düğmelerdir; bölgenin adı zaten söylediği için sayaç `aria-hidden`'dır. Tüm denetimler Tab, Enter ve Space ile çalışır.

## Sık yapılan hatalar

- `current`'ı 1'den başlıyor sanmak: ilk adım `0`'dır.
- `steps` dizisini sonradan değiştirip çubuğun izlemesini beklemek: bir kez okunur; yerine yeni bir Stepper çiz.
- Son adımı ele almamak: `onFinish` yoksa Finish düğmesi bir şey yapmaz.
- `panels` verip `onSelect` vermemek: adımı değiştirecek bir şey olmadığından Back / Next görünmez.
- Yazılan değerleri yalnız panelin içindeki alanlarda tutmak: adımı geri gelince panel yeniden çizilir. Değerleri üst
  bileşenin sahip olduğu sinyallerde ya da bir form nesnesinde tut.
