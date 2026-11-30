`PostCard`, bir sosyal akışın tek gönderisini çizer: yazar (avatar, ad, onay işareti, göreli zaman ve yer), isteğe
bağlı fotoğraf ızgarası, beğeni düğmesi ile dönen yorum ve paylaşım sayıları olan bir eylem satırı ve birkaç satırdan
sonra katlanan bir açıklama. Fotoğraflara çift dokunmak, markanın renklerinde patlayan büyük bir kalple gönderiyi
beğenir. Yalnızca görünümdür: gönderi verisi senindir ve her eylem, güncelleyebilmen için geri çağrı yapar.

## Ne zaman kullanılır

- Bir akış ya da profildeki gönderi ızgarası: **PostCard** (ayırıcılarla ayrılan akış için `variant="flat"`).
- Bir profil sayfasının üst kısmı: **ProfileHeader**.
- Kendi içeriğinle genel bir kart: **Card**.
- Hikâyeler: **StoryViewer** (tam ekran) ve **StoryRing** (avatarın etrafındaki halka).

## Nasıl çalışır

`post` bütün içeriktir; düz nesne ya da erişimci olabilir (March JSX'te `post={$post}` de canlı okunur), yani yeni bir
gönderi nesnesi fotoğrafları yeniden çizmeden kartı günceller. Parçalar yalnızca gösterdikleri şey değişince yeniden
çizilir: fotoğraf ızgarası görsel listesi değişince (beğeni görselleri yeniden yüklemez), başlık ad, avatar, onay
bayrağı, zaman ya da yer değişince.

Bir `Post` şudur: `{ id, author: { name, handle?, avatar?, verified? }, time, place?, text?, media?, likes, liked?,
comments?, shares? }`. `time` bir Date, ISO metni ya da zaman damgasıdır; göreli gösterilir ("5 min. ago"), `<time>`
öğesi tam ISO tarihini taşır.

- **Beğeni iyimserdir ve senin denetimindedir.** Kalp `post.liked` ve `post.likes`'ı gösterir. Basılınca (ya da
  beğenilmemişken bir fotoğrafa çift dokunulunca) kart `onLike(next, post)`'u çağırır; sen veriyi güncellersin, kalp ve
  sayı onu izler. Güncellemezsen hiçbir şey değişmez.
- **Yorum ve paylaşım**, `onComment` / `onShare` verdiğinde ya da sayı 0'dan büyükse görünen hayalet düğmelerdir
  (işleyicisiz olanlar devre dışıdır). Sayılar değişince döner. "View all N comments" (`viewAll`), `onComment` verilmiş
  ve yorum varsa görünür.
- **Açıklama**, yazarın kullanıcı adı (yoksa adı) kalın, ardından `text` olarak yazılır; `clamp` satıra katlanır
  (varsayılan 3, `0` hiç katlamaz) ve bir "more" düğmesi taşır; bir kez açılınca açık kalır.
- **Fotoğraflar.** `media`, MediaGrid için öğe listesidir; `onOpenMedia(index, tile, post)` hangisinin açıldığını
  söyler, böylece bir MediaLightbox gösterebilirsin. `doubleTapLike={false}` hareketi kapatır.
- **Menü.** `menu` menü öğeleri listesidir; öğe varsa bir ⋯ düğmesi çıkar ve her öğenin `onSelect`'i argüman olarak
  gönderiyi alır.
- `onAuthor`, yazar satırını (profile giden) bir düğme yapar.

## Prop'lar

- `post` — gönderi. Zorunlu.
- `onLike`, `onComment`, `onShare`, `onOpenMedia`, `onAuthor` — yukarıda anlatılan geri çağrılar; her biri gönderiyi alır.
- `menu` — ⋯ menüsünün öğeleri. `variant` — `"card"` (varsayılan, çerçeveli) ya da `"flat"`.
- `clamp` (3), `doubleTapLike` (true), `avatar` (true), `viewAll` (true) — katlama satırı ve anahtarlar.
- `time` — `true` (varsayılan, göreli), `false` ya da `(time) => içerik`.
- `labels` — kendi metinlerin: `post(author)`, `verified`, `options`, `like`, `comments(count)`, `share(count)`, `more`,
  `viewAll(count)`.
- `verifiedIcon`, `placeIcon`, `commentIcon`, `shareIcon`, `menuIcon`, `bigHeart` — kendi ikonların ya da düğümlerin;
  `false` onay işaretini, yer iğnesini ya da büyük kalbi gizler. `likeColor` — beğenilmiş kalbin renk jetonu
  (varsayılan pembe).
- `class` — `<article>`'a.

## Örnek

```tsx
import { PostCard, type Post } from "march/ui";

function Feed() {
  let $post: Post = {
    id: "p1",
    author: { name: "Elif Demir", handle: "elif", verified: true },
    time: new Date(Date.now() - 5 * 60_000),
    place: "Izmir",
    text: "Sunday on the pier. Back here next weekend?",
    media: [{ src: "/img/pier.jpg", alt: "The pier at sunset" }],
    likes: 41, liked: false, comments: 6,
  };
  return <PostCard
    post={$post}
    // optimistic update: change your data and the heart follows
    onLike={(next) => { $post = { ...$post, liked: next, likes: $post.likes + (next ? 1 : -1) }; }}
    onComment={() => openComments($post.id)}
    onOpenMedia={(i, tile) => openLightbox($post.media, i, tile)}
    menu={[{ label: "Report", onSelect: (post) => report((post as Post).id) }]}
  />;
}
```

## Erişilebilirlik ve klavye

Kart, "Post by <yazar>" adlı bir `<article>`'dır (`labels.post`). Beğeni, yorum, paylaşım, menü, "more" ve "View all"
denetimleri adlı gerçek düğmelerdir; yorum ve paylaşım adları sayıyı içerir. Büyük kalp süstür ve yardımcı
teknolojilerden gizlidir. Çift dokunuş yalnızca bir işaretçi kısayoludur: aynısını klavye kullanıcıları için kalp
düğmesi yapar.

## Sık yapılan hatalar

- `post`'u yerinde değiştirmek: kartın değişikliği görmesi için yeni bir nesne ver.
- `onLike`'ı unutmak: kalp gönderiyi değiştiremez, çift dokunuş yalnızca kalp animasyonunu oynatır.
- `labels`'ın göreli zamanı çevireceğini beklemek: o `relative` pipe'ından gelir; kendi metnin için `time` kullan.
