`CommentThread`, `Comment`'ten kurulmuş eksiksiz bir yorum bölümüdür: iç içe yanıtlar, en üste sabitlenen yorumlar,
tek satıra katlanan çözülmüş konular, "4 yanıtı daha göster" arkasına katlanan uzun yanıt listeleri, bir sıralama
anahtarı, yuvarlanan bir sayaç ve @bahsetme önerileri olan bir yazma kutusu. Ona düz bir yorum listesi ve kancalarını
verirsin; her eylemi hemen (iyimser olarak) gösterir ve kancan reddederse geri alır.

## Ne zaman kullanılır

- Bir gönderinin, makalenin, ürünün, fotoğrafın altındaki yorumlar; bir belge ya da tasarım üzerindeki inceleme
  konuları.
- Tek bir yorum: **Comment**. Bir sohbet: **ChatThread** ile **ChatComposer**.

## Nasıl çalışır

`comments` düz bir dizidir; bir yanıt `parentId`'sini belirtir. Konunun değişiklikleri geri yazabilmesi için
`bind:comments` (ya da bir sinyal) kullan; düz bir dizi içeride başlangıç listesi olarak tutulur. Üst düzey yorumlar
`sort`'a göre sıralanır (`"oldest"`, `"newest"` ya da `"top"`: en çok tepki), sabitlenenler önce gelir; yanıtlar her
zaman en eskiden yenisine dizilir. Yanıtlar `maxDepth` düzeye kadar bir kılavuz çizgisinde girintilenir; daha derinler
son düzeyde kalır, böylece dar ekranlarda yer hiç tükenmez.

- **Gönderme.** `me` ve `onSend` ile bir yazma kutusu çıkar (varsayılan altta). Gönder'e (ya da Ctrl/Cmd+Enter'a)
  basmak hemen bekleyen bir yorum ekler ve `onSend(text, parentId)`'yi çağırır. Onu değiştirmek için kaydedilen yorumu
  döndür, ya da hiçbir şey döndürme; reddedilen bir promise yorumu Yeniden dene ile başarısız işaretler. Yanıtla aynı
  yazma kutusunu yorumun altında açar; Escape kapatır.
- **Bahsetmeler.** `mentions` içindeki kişiler "@"'ten sonra çip olarak önerilir ve yorum gövdelerinde öne çıkarılır.
- **Tepki, sabitleme, çözme, silme.** `onReact`, `onPin`, `onResolve` ve `onDelete` önce listeyi değiştirir, sonra
  kancanı çağırır; ret listeyi geri koyar. Sabitle ve Çöz üst düzey yorumların "⋯" menüsünde, Sil kendi yorumlarında
  (yanıtlarıyla birlikte) görünür.
- **Yeni gelenler.** Konu açıkken (başkalarından) beliren yorumlar kayarak girer, bir kez parlar ve duyurulur.

## Prop'lar

- `comments`, `setComments`, `me`, `onSend`, `onReact`, `onPin`, `onResolve`, `onDelete`.
- `sort` (`bind:sort`), `sorts` (anahtarın seçenekleri, ya da false), `maxDepth` (3), `collapseAfter` (2).
- `mentions`, `composer` (`"bottom" | "top" | false`), `header` (false ya da `(count) => node`), `empty`,
  `renderComment`.
- `highlightNew`, `announce`, `labels`, `commentLabels`, `motion`, `enter`, `leave`.

## Örnek

```tsx
import { CommentThread } from "march/ui";

function PostComments(props: { postId: string }) {
  let $comments = loadComments(props.postId);
  return <CommentThread bind:comments={$comments} me={currentUser} mentions={team}
    onSend={(text, parentId) => api.post(props.postId, { text, parentId })}
    onReact={(c, emoji, on) => api.react(c.id, emoji, on)} onDelete={(c) => api.remove(c.id)} />;
}
```

## Sık yapılan hatalar

- Düz bir dizi verip değişkeninin değişmesini beklemek: `bind:comments` ya da bir sinyal kullan.
- Sunucu id atıyorsa `onSend`'den hiçbir şey döndürmemek: sonraki eylemler onun id'sini kullansın diye kaydedilen
  yorumu döndür.
- Yüklemeler arasında değişen id'ler: satırlar id ile anahtarlanır; kararsız id'ler giriş animasyonunu yeniden oynatır.
