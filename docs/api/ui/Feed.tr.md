`Feed`, sosyal bir zaman akışıdır: kişilerin kaydırdığı, yenilemek için aşağı çektiği ve daha fazlasını yüklemek için
kaydırmaya devam ettiği dikey bir gönderi akışı. Ona gönderileri ve birkaç geri çağrı verirsin; her gönderiyi sanal bir
listenin içinde bir PostCard olarak çizer (ekrana yakın gönderiler DOM'da bulunur, bin gönderi bile hızlı kalır), içerik
yüklenirken iskelet kartlar gösterir, yukarıda bir şey geldiğinde "3 yeni gönderi" hapı sunar ve "hepsini gördün"
işaretiyle biter.

## Ne zaman kullanılır

- Beğeni, yorum ve medya içeren bir gönderi, etkinlik ya da güncelleme akışı: **Feed**.
- Sıradan satırlardan oluşan uzun bir liste (görevler, kişiler): **VirtualList** ya da **List**.
- Kendi sayfasında tek bir gönderi: **PostCard**.
- Bir sohbet konuşması: **ChatThread**.

## Nasıl çalışır

`Feed` verinle yönetilir: `posts`'un sahibi sensin ve onu sen güncellersin; akış yalnızca gösterir.

- `posts`, `Post` nesnelerinden oluşan bir dizi (ya da erişimci) olmalıdır: `{ id, author: { name, handle?, avatar?,
  verified? }, time, place?, text?, media?, likes, liked?, comments?, shares? }`. `id` liste anahtarıdır; kararlı tut. Değişen
  bir gönderi (yeni bir `likes` sayısı) yerinde güncellenir.
- Kaydırma alanının ne gösterdiği üç duruma bağlıdır: `loading` true ise iskelet kartlar (`skeletons`, varsayılan 3);
  gönderi yok ve yükleme yoksa boş durum (küçük bir Empty ya da senin `empty` düğümün); aksi hâlde liste.
- Sonsuz kaydırma: listenin sonu görünüme girince `onLoadMore` çağrılır (aynı anda bir kez; yalnızca verilmişse ve
  `hasMore` `false` değilse). Dönen promise bekleyen durumdayken sonda bir iskelet kart durur. Bitince liste büyür. Son
  sayfadan sonra `hasMore={false}` yap: o zaman son işareti ("You're all caught up", dört renkli nokta) görünür;
  `end={false}` onu kaldırır, `end` kendi içeriğin olabilir. `hasMore`'u hiç vermemek "belki daha var" demektir; son
  işareti hiç görünmez.
- Çekip yenile: listenin üstünde aşağı sürüklemek `onRefresh`'i çağırır; aynı işleyici, çekme alanının klavye Refresh
  düğmesini de çalıştırır. `onRefresh` yoksa ya da `loading` iken çekme kapalıdır.
- Yeni gönderiler: `newCount` 0'dan büyükse üstte birincil bir hap ("3 new posts") yüzer. Ona basmak `onShowNew`'i çağırır
  (bekleyen gönderileri `posts`'a kat) ve akışı en üste kaydırır. `newPill` `false` ya da kendi metnin için
  `(count) => içerik` olabilir; `newColor` onu renklendirir (varsayılan mavi); `motion={false}` giriş animasyonunu atlar.
- `variant` `"card"` (varsayılan: aralıklı, çerçeveli ayrı gönderiler) ya da `"flat"` (ayırıcılarla kenardan kenara).
- Her gönderinin düğmeleri `onLike(next, post)`, `onComment(post)`, `onShare(post)`, `onOpenMedia(index, el, post)` ve
  `onAuthor(post)` çağırır; `menu` "..." menü öğelerini ekler, `clamp` gönderi metnini "daha fazla" ile satır sayısına
  sınırlar. `postProps` her gönderiye diğer PostCard prop'larını iletir, `renderPost(post)` PostCard'ın yerine geçer (`post`
  bir erişimcidir).
- `label` akışı yardımcı teknolojiler için adlandırır (varsayılan "Feed"); `labels` yükleme, boş, son ve hap metinlerini
  yeniden yazar.

## Örnek

```tsx
import { Feed, type Post } from "march/ui";

export function Timeline() {
  let $posts: Post[] = [];
  let $loading = true;
  let $hasMore = true;
  let $newCount = 0;

  const page = async (before?: string): Promise<Post[]> => (await fetch(`/api/posts${before ? `?before=${before}` : ""}`)).json();
  page().then((first) => { $posts = first; $loading = false; });

  return (
    <Feed
      posts={$posts}
      loading={$loading}
      hasMore={$hasMore}
      newCount={$newCount}
      onLoadMore={async () => {
        const more = await page($posts[$posts.length - 1]?.id);
        $posts = [...$posts, ...more];
        $hasMore = more.length > 0; // false at the end: the "all caught up" mark appears
      }}
      onRefresh={async () => { $posts = await page(); }}
      onShowNew={() => { $newCount = 0; /* merge the waiting posts into $posts */ }}
      onLike={(liked, post) => fetch(`/api/posts/${post.id}/like`, { method: liked ? "POST" : "DELETE" })}
    />
  );
}
```

## Erişilebilirlik ve klavye

Liste, etiketli ("Feed") sanal bir listedir; iskelet durumları yükleme etiketiyle `aria-busy`'dir, daha fazla yükleme ise
bir durum bölgesidir. Gönderiler kendi düğmeleri olan makalelerdir; düğmelere her düğme gibi Tab ile ulaşılır. Çekip yenile
bir dokunma hareketidir; klavye ve ekran okuyucu kullanıcıları çekme alanından bir Refresh düğmesi alır. Yeni gönderiler
hapı gerçek bir düğmedir ve ilk sıradadır; bulması kolaydır.

## Sık yapılan hatalar

- Her yenilemede her gönderiye yeni bir `id` vermek: tüm liste yeniden kurulur ve kaydırma konumu kaybolur. Sunucunun
  kimliğini kullan.
- `hasMore`'u vermeyip son işaretinin neden hiç görünmediğini merak etmek: son sayfada `false` yap.
- Akışı yüksekliği olmayan bir öğeye koymak: akış kaydırma alanıdır; kabının bir yüksekliği olmalı (kabının %100'ünü
  doldurur: bir flex çocuğu ya da sabit yükseklik).
