`PostSkeleton`, bir gönderi biçiminde gri, parıldayan bir yer tutucudur: yuvarlak bir avatar, ad ve zaman için iki satır,
isteğe bağlı bir fotoğraf bloğu ve iki satır metin. Bir gönderinin görüneceği yerde, verisi hâlâ yoldayken göster; böylece
sayfa şeklini korur ve gerçek gönderi gelince hiçbir şey zıplamaz.

## Ne zaman kullanılır

- Kendi PostCard listeni yazıyorsun ve yükleme yer tutucuları gerekiyor: `Array.from({ length: 3 }, () => <PostSkeleton />)`.
- **Feed** kullanıyorsan: ilk sayfa yüklenirken ve sonraki sayfa yüklenirken zaten iskelet kartlar çizer ve akışa verdiğin
  `variant`'ı iletir. Onları kendin eklemezsin.
- Başka şekiller için yer tutucular: **Skeleton** (satırlar, daireler, bloklar); PostSkeleton ondan yapılmıştır.

## Nasıl çalışır

`PostSkeleton` statik bir öğedir: sinyal yok, temizlenecek bir şey yok. Kart ya da düz gönderi görünümüyle bir `div` çizer;
`aria-hidden="true"` taşır (yardımcı teknoloji için bilgi taşımaz; yükleme durumunu Feed'in `aria-busy` ve bir etiketle
yaptığı gibi kapta duyur) ve şu parçalardan oluşur: yanında iki satırlık bir Skeleton olan dairesel bir Skeleton, fotoğraf
için isteğe bağlı bir blok Skeleton ve metin için iki satırlık bir Skeleton.

- `media` - fotoğraf bloğunu çizer. Varsayılan true; `false` yalnızca metinli bir gönderi yer tutucusu verir (Feed
  dönüşümlü kullanır; ikinci iskeletin fotoğrafı yoktur ve yığın gerçek içerik gibi görünür).
- `variant` - `"card"` (varsayılan) onu kart gönderisi gibi çerçeveler, `"flat"` kenardan kenara akışla eşleşir. Yer
  tutucu ile son gönderinin aynı dış hatlara sahip olması için gönderilerinle aynı variant'ı kullan.

## Örnek

```tsx
import { PostSkeleton, PostCard, type Post } from "march/ui";

export function Posts() {
  let $posts: Post[] = [];
  let $loading = true;
  fetch("/api/posts").then((r) => r.json()).then((list) => { $posts = list; $loading = false; });

  return (
    <div aria-busy={$loading}>
      <If when={$loading}>
        {/* three placeholders, the middle one without a photo */}
        <PostSkeleton />
        <PostSkeleton media={false} />
        <PostSkeleton />
      </If>
      <For each={$posts} key="id">{(post) => <PostCard post={post} />}</For>
    </div>
  );
}
```

## Sık yapılan hatalar

- Onu yardımcı teknoloji için tek yükleme işareti yapmak: ondan gizlidir; `aria-busy` ya da bir durum iletisi ayarla.
- İstek başarısız olunca sonsuza dek göstermek: onu bir hata ya da boş durumla değiştir.
