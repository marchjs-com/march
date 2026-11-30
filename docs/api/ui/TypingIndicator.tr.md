`TypingIndicator`, konuşmada birinin yazmakta olduğunu gösterir: sırayla yükselen üç nokta; ya küçük bir sohbet
balonunda ya da "Deniz yazıyor…" gibi bir cümleyle aynı satırda. Ona şu anda yazan kişilerin adlarını verirsin; liste
boşalınca kaybolur. Yalnızca noktalar görünürken bile ekran okuyucular cümleyi kibar (polite) bir canlı bölge üzerinden
duyar.

## Ne zaman kullanılır

- Sohbette, yorum kutusunda, ortak bir belgede "biri yazıyor": **TypingIndicator**.
- Bunu zaten son mesajın altında gösteren bütün bir konuşma: **ChatThread** (`typing` prop'unu ver).
- Kendi elementin için yalnızca cümle (sekme başlığı, liste satırı): **typingText()** yardımcısı.
- Birinin yazması olmayan süren bir iş (kaydetme, yükleme): **Spinner** ya da **StatusDot**.

## Nasıl çalışır

`TypingIndicator` bir kez çalışır ve `<span class="m-typing" role="status" aria-live="polite">` döndürür.

- Görünürlüğe `names` karar verir: boş olmayan dizi gösterir, boş dizi gizler (`is-off`, `display: none`) ve noktaları
  durdurur. `names` hiç verilmezse noktalar cümlesiz görünür (biri yazıyor, kim olduğu bilinmiyor).
- Cümle `label(names)`'den ya da varsayılan olarak **typingText**'ten gelir: "Deniz yazıyor…", "Deniz ve Ali yazıyor…",
  "3 kişi yazıyor…". Ekran okuyucular için her zaman DOM'dadır; `text` doğruysa görünür de olur; bu, `variant="inline"`
  için varsayılandır, `"bubble"` için değildir.
- `variant="bubble"` (varsayılan) noktaları karşı tarafın ChatBubble'ı gibi küçük bir balona koyar (sağdan sola
  sayfalarda aynalanır); `"inline"` noktaları ve cümleyi tek satıra koyar; bir alanın altı ya da bir başlık için.
- Noktalar yerel vurgu renginde üç **StatusDot**'tur (`m:color` başka renk vermedikçe marka mavisi). Görünür
  oldukları sürece hareket motorunda döngüye girerler; döngü 1,1 s, noktalar arası 150 ms: `motion="lift"` (varsayılan)
  her noktayı yükseltip parlatır, `"fade"` yalnızca sırayla parlatır, `"none"` durgun bırakır. Liste boşalınca ya da
  bileşen kaldırılınca döngü durur; azaltılmış hareket tercihine uyulur.

## Prop'lar

- `names` — yazanlar, görünen adlarıyla. Düz dizi ya da erişimci / sinyal. Boşsa gizlenir.
- `variant` — `"bubble"` (varsayılan) ya da `"inline"`.
- `text` — cümleyi görünür yapar. Varsayılan: inline için `true`, bubble için `false` (her iki durumda da duyurulur).
- `label` — `(names) => string`, kendi cümlen ("2 kişi yazıyor").
- `dots` — `true` (varsayılan), `false` (yalnız cümle) ya da noktaların yerine kendi düğümün.
- `motion` — `"lift"` (varsayılan), `"fade"`, `"none"`. Yalnızca hazır noktalara uygulanır.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { TypingIndicator } from "march/ui";
import { onCleanup } from "march";

function ChatFooter(props: { channel: { onTyping: (fn: (names: string[]) => void) => () => void } }) {
  let $typing: string[] = [];
  // the server tells us who is typing; assign a new array each time
  const stop = props.channel.onTyping((names) => { $typing = names; });
  onCleanup(stop);
  return <footer class="chat-footer">
    <TypingIndicator names={$typing} variant="inline" />
  </footer>;
}
```

## Erişilebilirlik ve klavye

Kök `aria-live="polite"` taşıyan bir `status` bölgesidir; cümle değişince ("Deniz yazıyor…") ekran okuyucu onu bir
sonraki duraklamada, sözü kesmeden bir kez duyurur. Noktalar `aria-hidden`'dır. Liste boşalınca cümle de boşalır ve
hiçbir şey duyurulmaz. Klavye davranışı yoktur ve hiç odak almaz.

## Sık yapılan hatalar

- Aynı diziye eleman eklemek (`$typing.push(name)`): sinyal değişmez, gösterge güncellenmez. Yeni bir dizi ata.
- Gizlemek için `names`'i vermemek: `names`'in olmaması "noktaları göster" demektir; gizlemek için `[]` ver.
- Görünen ad yerine kullanıcı kimliği vermek: cümle "u_81f2 yazıyor…" olur.
- Azaltılmış hareket isteyen kullanıcılar için `motion="none"` vermek: gerekmez; hareket motoru noktaları onlar için
  zaten durgun tutar.
