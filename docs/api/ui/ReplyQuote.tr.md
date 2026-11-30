`ReplyQuote`, hangi mesaja yanıt verildiğini gösteren küçük kutudur: ilk satırda mesajı kimin yazdığı, altında
yazdıklarının kısaltılmış hali; başlangıç kenarında renkli bir çubuk. Sohbette iki yerde görünür. Bir mesaj balonunun
içinde, yanıtın üstündeki alıntıdır (basınca asıl mesaja gidebilir). Mesaj alanının üstünde ise yanıtı iptal etmek için
× düğmesi olan "yanıtlanıyor" önizlemesidir.

## Ne zaman kullanılır

- Bir yanıtın içindeki alıntılanmış mesaj ya da yazma alanının üstündeki "yanıtlanıyor" şeridi: **ReplyQuote**.
- Bütün bir sohbet mesajı (alıntı `reply` prop'undan senin için çizilir): **ChatBubble**.
- Bu önizlemeyi kendisi gösteren mesaj alanı: **ChatComposer**.
- Bir makalede uzun bir pasajı alıntılamak: `<blockquote>`; ReplyQuote metni bilerek birkaç satıra keser.

## Nasıl çalışır

`ReplyQuote` bir kez çalışır ve `<div class="m-reply-quote">` döndürür. `name`, `text`, `lines`, `variant`, `bar` ve
`closeLabel` bir değer ya da erişimci alır ve yerinde güncellenir.

- Kutunun içinde: ad (`<b class="m-reply-quote-name">`), ardından **ClampText** ile `lines` satıra (varsayılan 2)
  kesilmiş, üç noktalı ve "devamını göster"siz metin. `lines={0}` metnin tamamını gösterir.
- `onClick` verilince ad ve metin gerçek bir `<button>` içine alınır (alıntılanan mesaja gitmek için); verilmezse düz
  bir `<span>` içindedir.
- `trail` metinden sonra gelir (alıntılanan fotoğrafın küçük resmi); vazgeç IconButton'ı en sondadır ve yalnızca
  `onClose` verilmiş ve `close` `false` değilse çizilir.
- Renk: çubuk ve ad yerel vurgu rengini kullanır; varsayılan marka turuncusudur (kutu `data-m-color="brand-orange"`
  yazar; bileşene verilen `m:color` onun yerine geçer). `variant="inverse"` renkli bir balon içindir: daha koyu, yarı
  saydam bir kutu; çubuk ve ad balonun metin renginde. `bar={false}` çubuğu kaldırır.
- Verdiğin diğer öznitelikler (`id`, `data-*`, `aria-*`, `ref`) kutuya geçer.

## Prop'lar

- `name` — ilk satır: alıntılanan kişi ("Deniz") ya da kendi satırın ("Deniz'e yanıt"). Metin ya da düğüm.
- `text` — alıntılanan metin.
- `lines` — metinden tutulan satır sayısı. Varsayılan `2`; alan üstündeki önizleme için `1`; `0` hepsini gösterir.
- `variant` — `"soft"` (varsayılan, renkli bir kutu) ya da `"inverse"` (renkli bir balonun içinde).
- `bar` — `false` renkli çubuğu kaldırır. Varsayılan `true`.
- `onClose` — vazgeç düğmesini gösterir ve ona basılınca çağrılır.
- `close` — `false`, `onClose` verilmiş olsa bile vazgeç düğmesini gizler; bir ikon varsayılan ×'in yerine geçer.
- `closeLabel` — vazgeç düğmesinin erişilebilir adı. Varsayılan "Yanıtı iptal et".
- `trail` — metinden sonraki içerik: fotoğraf küçük resmi, kendi denetimin.
- `onClick` — alıntıyı bir düğme yapar; `(event) => void`.
- `class` — kutuya eklenen sınıflar.

## Olaylar

- `onClick(event)` — alıntıya basıldı (asıl mesaja kaydır, onu vurgula).
- `onClose()` — vazgeç düğmesine basıldı ("yanıtlanıyor" durumunu temizle).

## Örnek

```tsx
import { ReplyQuote, Textarea, IconButton } from "march/ui";
import { If } from "march";
import { send } from "march/icons";

interface Msg { id: string; author: string; text: string }

function Composer(props: { replyTo: () => Msg | null; cancelReply: () => void; jumpTo: (id: string) => void;
  send: (text: string) => void }) {
  let $text = "";
  return <div class="composer">
    <If when={props.replyTo()}>{(m) =>
      // the preview: one line of the text, a cancel button, and a jump back to the original
      <ReplyQuote name={`Replying to ${m.author}`} text={m.text} lines={1}
        onClick={() => props.jumpTo(m.id)} onClose={props.cancelReply} />}
    </If>
    <Textarea bind:value={$text} placeholder="Message" />
    <IconButton icon={send} label="Send" on:click={() => { props.send($text); $text = ""; }} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Ad ve metin düz metindir, sırayla okunur; kesilen metin ekran okuyucular için tam içeriğini korur. `onClick` ile ikisi
tek bir gerçek düğme olur (Tab, Enter, Boşluk). Vazgeç düğmesi onun yanında ayrı bir IconButton'dır, alıntı düğmesinin
içine asla yerleştirilmez ve kendi adı vardır ("Yanıtı iptal et"). `onClick` ve `onClose` yoksa içinde odak alan bir şey
yoktur.

## Sık yapılan hatalar

- Çubuğun rengini değiştirmek için `color="brand-green"` yazmak: `color` bir prop değildir ve atılır;
  `m:color="brand-green"` kullan.
- Kendi mavi balonunun içinde varsayılan `soft` görünümü kullanmak: ad ve çubuk karşıtlığını kaybeder. Orada
  `variant="inverse"` kullan (ChatBubble bunu kendi mesajlarında senin yerine yapar).
- `close={false}` verip `onClose`'un Escape ile çalışmasını beklemek: bileşenin tuş işleme davranışı yoktur; Escape'i
  yazma alanında sen karşıla.
- Mesajın tamamını (resimleriyle) `text`'e koymak: metin `lines` satıra kesilir; küçük resmi `trail` ile göster.
