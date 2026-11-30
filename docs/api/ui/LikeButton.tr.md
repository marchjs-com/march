`LikeButton`, bir gönderinin, fotoğrafın ya da yorumun altındaki kalp ve yanındaki beğeni sayısıdır. Ona basmak sana
yeni durumu söyler; sen onu saklar ve sayıyı değiştirirsin, düğme de sosyal uygulamalardan beklenen geri bildirimi
oynatır: kalp ezilip daha büyük olarak geri yaylanır, renkle dolar, çevresinde bir halka büyür ve küçük parçacıklar
saçılır. Beğeniyi geri almak, patlamasız kısa bir basma hareketidir. Yanındaki sayı rakam rakam yuvarlanır (bir
CountRoll'dur).

## Ne zaman kullanılır

- Tek bir öğeyi beğenmek / favorilere eklemek, sayılı ya da sayısız: **LikeButton**.
- Birkaç emoji tepkisi arasından seçmek: **ReactionPicker** (ya da ana tepki için LikeButton, gerisi için bir seçici).
- Yer imi, yıldız, sabitleme: yine LikeButton; kendi `icon`'un (yıldız, yer imi) ve `label`'ınla.
- Kutlamasız bir aç/kapa düğmesi (Sessize al, Satırları kaydır): `pressed` ile bir **Button**.
- Düğme olmayan bir şey üzerinde aynı kalp efekti (fotoğrafa çift dokunma): LikeButton'ın yanında dışa açılan
  `heartPop(el, on)` ve `heartBurst(el, options)` yardımcıları.

## Nasıl çalışır

`LikeButton` bir kez çalışır ve ghost türünde, hap biçimli bir **Button** (`class="m-like"`) döndürür. Denetimlidir:
`liked` ne diyorsa onu gösterir, basmak yalnızca ters değerle `onToggle(next)`'i çağırır.

- Basınca önce `onToggle(next)`'i çağırır, sonra hareketi oynatır: ikon zıplar (`pop={false}` değilse), `next`
  `true` ise kalpten bir patlama başlar (`burst={false}` değilse). Patlamanın büyüklüğü `size`'a uyar: sm / md / lg için
  20 / 26 / 34 px yarıçap; `burstOptions` parçacık sayısını, yarıçapı ve halkayı değiştirir.
- Beğenilmiş görünüm: `aria-pressed="true"`, `is-liked` sınıfı ve yerel vurgu rengiyle dolu kalp; bu renk `m:color`
  başka bir renk vermedikçe marka pembesidir.
- Sayı: `count` prop'u verilmişse etiket olarak bir CountRoll çizilir. 0'da gizlenir, sayı değişince yukarı ya da aşağı
  yuvarlanır. Sayısız bir kalp için `count`'u hiç verme.
- Hepsi hareket motorunda çalışır; azaltılmış harekette patlama atlanır, yalnızca dolgu değişir.

## Prop'lar

- `liked` (zorunlu) — kullanıcı bunu beğeniyor mu. Düz değer ya da erişimci / sinyal.
- `onToggle` (zorunlu) — `(next: boolean) => void`. `liked`'ı ve sayıyı burada güncelle.
- `count` — kalbin yanındaki sayı (erişimci ya da değer). `null` 0 sayılır; 0 gizlenir.
- `countFormat` — `"compact"` (varsayılan, `1,2 B`), `"full"` (`1.234`) ya da Intl seçenekleri `{ format, decimals }`;
  CountRoll'a geçer.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"`.
- `icon` — kalp yerine kendi ikonun: `march/icons`'tan bir ikon, bir düğüm ya da her durum için başka ikon çizmek üzere
  `(liked) => node`. Bir March ikonu, kalple aynı beğenide dolma görünümünü alır.
- `label` — erişilebilir ad. Varsayılan "Beğen".
- `pop` — `false` her geçişteki ikon zıplamasını kapatır.
- `burst` — `false` beğenideki parçacıkları kapatır.
- `colors` — `"brand"` (varsayılan: dört marka renginde parçacıklar) ya da `"single"` (kalbin rengi).
- `burstOptions` — `{ count?, radius?, ring? }`: parçacık sayısı (varsayılan 10), uçuş mesafesi; `ring: false` halkayı
  kaldırır.
- `class` — düğmeye eklenen sınıflar.

## Örnek

```tsx
import { LikeButton } from "march/ui";

function PostFooter(props: { post: { id: string; liked: boolean; likes: number };
  like: (id: string, on: boolean) => Promise<void> }) {
  let $liked = props.post.liked;
  let $likes = props.post.likes;
  const toggle = async (on: boolean) => {
    // optimistic: the heart and the count change at once
    $liked = on;
    $likes += on ? 1 : -1;
    try { await props.like(props.post.id, on); }
    catch { $liked = !on; $likes += on ? -1 : 1; }   // undo on failure
  };
  return <footer class="post-footer">
    <LikeButton liked={$liked} count={$likes} onToggle={toggle}
      label={`Like, ${$likes} likes`} />
  </footer>;
}
```

## Erişilebilirlik ve klavye

`aria-pressed` taşıyan yerel bir düğmedir: Tab ile ulaşılır, Enter ve Boşluk ile açılıp kapanır, ekran okuyucu "Beğen,
aç/kapa düğmesi, basılı" der. Erişilebilir ad `label`'dır (varsayılan "Beğen") ve düğmenin içeriğinin yerine geçer:
sayı adın parçası olarak **okunmaz**. Kullanıcıların sayıyı duyması gerekiyorsa onu `label`'a koy (örnekteki gibi).
Patlama katmanı `aria-hidden`'dır.

## Sık yapılan hatalar

- `onToggle` içinde `liked`'ı güncellememek: düğme patlamayı oynatır ama beğenilmemiş kalır. Denetimlidir.
- Hiç sayı göstermemesi gereken bir gönderi için `count={0}` vermek: 0 zaten gizlenir ama etiket yeri yine ayrılır;
  sayısız kalp için `count`'u hiç verme.
- Rengini değiştirmek için `color="brand-gold"` yazmak: `color` prop'u yoktur; ortak prop `m:color="brand-gold"`'u
  kullan.
- Sinyali güncellemeden önce sunucuyu çağırmak: kalp ancak yanıt gelince tepki verir. Önce güncelle, hata olursa geri
  al.
