`Comment` tek bir yorumdur: yazarın kendi renginde avatarı, doğrulama işareti ve rol rozetiyle adı, ne zaman yazıldığı,
@bahsetmeleri öne çıkarılmış metin, bir "düzenlendi" işareti, altındaki tepkiler, bir Yanıtla düğmesi ve bir "⋯"
menüsü. Yalnızca veriden tek bir yorum çizer ve insanların yaptığını bildirir; bütün bir tartışmayı ondan
`CommentThread` kurar.

## Ne zaman kullanılır

- Tek bir yorum: bir gönderinin altında, bir incelemede, bir belgenin yanında, bir moderasyon kuyruğunda.
- Yanıtları, sıralaması ve yazma kutusu olan tam bir tartışma: **CommentThread**.
- Bir konuşmadaki sohbet mesajı: **ChatBubble** / **ChatThread** (baloncuklar, diziler, okundu bilgisi).

## Nasıl çalışır

Her şey canlı okunur (düz değerler, sinyaller ya da getter'lar). Renk, yazarın `id`'sinden (ya da adından)
PresenceStack ve LiveCursors'ın kullandığı aynı palet üzerinden gelir; böylece bir kişinin her ekranda tek rengi olur;
`author.color` bunu geçersiz kılar.

- **Gövde.** Bir string, her `@kelime`'si bahsetmeye çevrilmiş metin olarak gösterilir (verilmişse yalnız `mentions`
  içindeki adlar). `onMention` ile bahsetmeler bağlantı düğmesi olur. Gövde olarak herhangi bir düğüm de çalışır.
- **Tepkiler.** `reactions`, `{ emoji, count, mine? }[]`'dir; sayısı sıfır olan çipler gizlenir. `onReact` ile çipler
  aç/kapa düğmesi olur ve bir "+" ReactionPicker açar; veriyi sen güncellersin (ya da CommentThread'e bırakırsın).
  Sayılar yuvarlanır, yeni çip zıplayarak gelir.
- **Gönderim durumları.** `pending` yorumu soluklaştırır ve "Sending…" der; `failed` "Not sent." ile Yeniden dene'yi
  (`onRetry`) gösterir.
- **Vurgu.** `highlight` true olunca yorum bir kez vurgu renginde yıkanır ve eski haline döner.

## Prop'lar

- `author` — `{ id?, name, src?, color?, verified?, role? }`; `time`; `body`; `edited`.
- `reactions`, `onReact(emoji, on)`, `picker` ("+" seçicisinin emojileri ya da false).
- `onReply`, `menu` ("⋯" menüsünün MenuItem[]'i), `actions` (daha fazla düğme, ya da eylem satırı olmasın diye false),
  `badges`.
- `avatar` (false ya da kendi düğümün), `mentions`, `onMention`, `pending`, `failed`, `onRetry`, `highlight`.
- `size` — `"md"` ya da `"compact"` (yanıtlar); `labels` — bütün metinler; `motion`, `enter`, `react`, `appear` —
  animasyonlar.

## Örnek

```tsx
import { Comment } from "march/ui";

function Review(props: { review: Review }) {
  let $reactions = props.review.reactions;
  const toggle = (emoji: string, on: boolean) => {
    $reactions = $reactions.map((r) => (r.emoji === emoji ? { ...r, count: r.count + (on ? 1 : -1), mine: on } : r));
  };
  return <Comment author={props.review.author} time={props.review.at} body={props.review.text}
    reactions={$reactions} onReact={toggle} onReply={() => openReply(props.review.id)}
    menu={[{ label: "Report", onSelect: () => report(props.review.id) }]} />;
}
```

## Sık yapılan hatalar

- `onReact`'in sayıları kendiliğinden değiştirmesini beklemek: Comment yalnızca bildirir; `reactions`'ı sen güncelle
  (CommentThread bunu yapar).
- Gövdeye HTML'i string olarak vermek: metin olarak gösterilir. Zengin içerik için bir düğüm ver.
- `id`'siz yeni bir yazar nesnesi kullanmak: renk o zaman addan gelir; kararlı renkler için id ver.
