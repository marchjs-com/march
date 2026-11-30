`VirtualList` çok uzun bir listeyi, sayfada yalnızca görünen alana yakın satırları tutarak gösterir. 100.000 gönderilik
bir akış 20 gönderilik biri kadar hafif kayar; çünkü göremediğin satırlar DOM'da yoktur, onların yerini üstte ve altta
boşluk tutar. Satırlar her yükseklikte olabilir (fotoğraflı bir gönderinin yanında tek satırlık bir gönderi); her biri
göründüğünde ölçülür ve üstündeki bir satır büyüyüp küçüldüğünde liste içeriği yerinde tutar. Sen ögeleri ve bir
`render` fonksiyonunu verirsin, hangi satırların var olacağına liste karar verir.

## Ne zaman kullanılır

- Kullanıcının içinde kaydırdığı yüzlerce ya da daha fazla satır (akışlar, sohbetler, günlükler, arama sonuçları, büyük
  seçiciler): **VirtualList**.
- Kısa bir liste (birkaç düzine satır): düz bir `<For>` daha basittir ve tarayıcının sayfada bul'u (Ctrl+F) her satırda
  çalışır.
- Sütunlu, sıralamalı ve seçimli tablo: **DataGrid** (kendi satırlarını kendisi sanallaştırır).
- Gönderileri, yüklemesi ve aşağı çekip yenilemesiyle hazır bir sosyal akış: **Feed** (VirtualList üzerine kurulu).

## Nasıl çalışır

`VirtualList` bir kök `.m-vlist`, isteğe bağlı `header`, çizilen satırları tutan bir pencere `.m-vlist-win` ve isteğe
bağlı `footer` çizer. Pencerenin üst ve alt iç boşluğu, çizilmeyen satırların yüksekliklerine eşittir.

- **Aralık:** kaydırmada, boyut değişiminde ve ögeler değişince görünür alanla ve onun üstünde / altında `overscan`
  piksellik bölgeyle kesişen satırları hesaplar; ölçülmüş yükseklikleri (henüz ölçülmeyenler için `estimate`'i)
  kullanır. Okuma ve yazmalar hareket motorunun karesinde (`measure`) toplanır, her kaydırma olayında bir kez değil.
- **Satırlar:** çizilen her satır bir `.m-vlist-row` içine sarılır ve kendi reaktif kökünde oluşturulur. Anahtarı
  aralıkta kaldıkça satır korunur; aralıktan çıkınca atılır (etkileri ve dinleyicileri temizlenir).
- **Güncellemeler:** `render`, `item`'ı bir erişimci olarak alır. `items` değişip aynı anahtarlı satır hâlâ çiziliyse
  erişimcisi güncellenir; JSX'teki `item().likes` satırı yeniden kurmadan yerinde güncellenir. Varsayılan sıra
  numarası anahtarında satır bir ögeye değil bir konuma aittir: ögeler yer değiştirince o konumdaki satır yeni ögeyi
  gösterir ama DOM durumunu (odak, açık bir menü, oynayan bir video) ve ölçülen yüksekliğini korur.
- **Yükseklikler:** her satırı bir `ResizeObserver` ölçer. Görünür alanın üstündeki bir satırın yüksekliği değişirse
  kaydırma konumu fark kadar düzeltilir; okuduğun yer zıplamaz. `items`'tan çıkan anahtarların yükseklikleri unutulur.
- **Kaydırma alanı:** `scroll="self"` (varsayılan) listenin kendisini kaydırır; ebeveyninden bir yükseklik almalıdır
  (`height: 100%`'dür). `scroll="parent"` en yakın kayan üst ögeyi (bir panel, PullToRefresh ya da sayfa) kullanır.
- **Liste sonu:** görünür alan sona `endDistance` kadar yaklaşınca `onEndReached` çalışır; öge sayısı başına bir kez,
  yani yeni ögeler gelene kadar tekrar çalışmaz.
- Bileşen sayfadan kalkınca her şey temizlenir.

## Prop'lar

- `items` — ögeler: dizi, sinyal ya da erişimci. Güncellemek için diziyi değiştir; yerinde değiştirmeyi görmez.
- `key` — `(item, index) => string | number`: kalıcı anahtar. Varsayılan: sıra numarası. Değişen her listede ver.
- `render` — `(item, index, liveIndex) => node`: bir satır çizer; `item()` aynı anahtarın güncellemelerini izler. `index`,
  satır oluşturulduğundaki konumdur; üçüncü argüman `liveIndex()` ögeler yer değiştirdiğinde satırın güncel konumunu
  izleyen bir erişimcidir. `render` yoksa satır ögenin `title`, `label` ya da `name` alanını, yoksa ögenin metnini
  gösterir.
- `estimate` — henüz ölçülmemiş satırlar için varsayılan px yükseklik. Varsayılan 120. Tahmin yakınsa düzeltme azalır.
- `overscan` — görünür alanın iki yanında da çizilen ek px. Varsayılan 600.
- `gap` — satırlar arası px. Varsayılan 0.
- `scroll` — `"self"` (varsayılan) ya da `"parent"`.
- `onEndReached()` — daha fazla yükle (sonsuz kaydırma). `endDistance` — onu tetikleyen, sona px uzaklık. Varsayılan
  800.
- `header` / `footer` — kaydırma alanının içinde, satırlardan önce ve sonra düğümler (başlık, yükleyici, "Başka
  gönderi yok").
- `label` — satır kabının erişilebilir adı; erişimci olabilir.
- `role` — satır kabının rolü. Varsayılan `"list"`. Başka bir rolde (`"listbox"`, `"menu"`) satır sarmalayıcıları
  `presentation` olur; rolü, durumu ve `aria-posinset` / `aria-setsize`'ı senin çizdiğin satırlar taşımalıdır.
- `id` — satır kabının kimliği (bir combobox'ın `aria-controls`'u için).
- `api(handle)` — bir kez bir tutamaç alır: `handle.scrollToIndex(i, "nearest" | "start" | "center")` bir satırı
  görünür alana getirir (seçicide klavyeyle gezinme).
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { VirtualList } from "march/data";
import { Spinner } from "march/ui";

type Post = { id: string; author: string; text: string; likes: number };

function Timeline(props: { load: (after?: string) => Promise<Post[]> }) {
  let $posts: Post[] = [];
  let $loading = false;
  let $done = false;
  const more = async () => {
    if ($loading || $done) return;
    $loading = true;
    const next = await props.load($posts.at(-1)?.id);
    $posts = [...$posts, ...next];   // a new array: the list sees it
    $done = next.length === 0;
    $loading = false;
  };
  void more();
  return <div style="height: 80vh">
    <VirtualList
      items={$posts}
      key={(p) => p.id}
      estimate={140}
      gap={8}
      label="Gönderiler"
      onEndReached={more}
      // item is an accessor: a new like count updates this row in place
      render={(post) => <article class="post">
        <strong>{post().author}</strong>
        <p>{post().text}</p>
        <span>{post().likes} beğeni</span>
      </article>}
      footer={<div class="feed-end">{$loading ? <Spinner /> : $done ? "Başka gönderi yok" : null}</div>}
    />
  </div>;
}
```

## Erişilebilirlik ve klavye

Satır kabı, `aria-posinset` ve `aria-setsize` taşıyan `listitem`'lardan oluşan bir `role="list"`'tir (`label` ile
adlandırılır); yalnızca bir pencere satır var olsa da ekran okuyucu "10.000 ögeden 41." diyebilir. Header ve footer bu
listenin dışındadır. Tab çizilen satırlardaki odaklanabilir içerikte gezer; tarayıcı odağı izleyerek kaydırır, liste
sonraki satırları çizer. Çizilmeyen satırlar tarayıcının sayfada aramasıyla bulunamaz. Seçici için
`role="listbox"` kullan, satırlarına `role="option"` ver ve etkin seçenek değiştikçe `scrollToIndex`'i çağır.

## Sık yapılan hatalar

- `scroll="self"` için yükseklik vermemek: liste tam boyuna uzar ve sığan her şeyi, belki tüm satırları çizer.
  Ebeveyne yükseklik ver ya da kayan bir kabın içinde `scroll="parent"` kullan.
- Diziye eleman eklemek (`$posts.push(p)`): liste görmez. Yeni bir dizi ata.
- Değişen bir listede `key` vermemek: satırlar ve ölçülen yükseklikler konumları izler; başa ekleme sonrası her satır
  önceden orada olan ögenin DOM durumunu ve yüksekliğini korur, içerik zıplar.
- `item`'ı çağırmadan okumak (`post.text`): bir erişimcidir; `post().text` yaz.
- Ögeler yer değiştirdikten sonra `index`'e güvenmek: oluşturulma anındaki konumdur, canlı değildir; güncel konum için
  `liveIndex()` oku (`render`'ın üçüncü argümanı).
- `onEndReached` işini korumasız yazmak: öge sayısı başına bir kez çalışır, ama yükleyicin yine de istek sürerken
  gelen çağrıları yok saymalıdır.
