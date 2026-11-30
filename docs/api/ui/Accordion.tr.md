`Accordion` birkaç bölümü alt alta dizer; her bölümün tıklayınca gövdesini açıp kapatan bir başlığı vardır. "Metin bir
kerede gösterilemeyecek kadar çok, ama kullanıcıya yalnızca bir kısmı lazım" durumunun bilinen çözümüdür: SSS, bir
ürünün altındaki kargo / iade / garanti blokları, bir formun gelişmiş ayarları. Varsayılan olarak bir bölümü açmak açık
olanı kapatır; `multiple` ile birden çok bölüm açık kalabilir. Gövde yüksekliği canlandırılarak açılır, başlığın
sonundaki ok döner, klavyeyle başlıklar arasında ok tuşlarıyla gezilir.

## Ne zaman kullanılır

- Kullanıcının birini ya da birkaçını okuduğu, birbirinden bağımsız bölümler: **Accordion**.
- Kendi başına açılıp kapanan tek bir "Daha fazla" / "Gelişmiş seçenekler" bloğu: **Disclosure** daha hafiftir (tek
  tetikleyici, tek gövde, yönetilecek liste yok).
- Birbirinin alternatifi olan ve ekranda aynı yeri kaplaması gereken bölümler (Profil / Güvenlik / Faturalama):
  **Tabs**. Accordion'da bütün başlıklar görünür kalır ve içerik sayfayı aşağı iter.
- Uzun, iç içe bir hiyerarşi (klasörler, kategoriler): **Tree**.
- Kullanıcının sırayla geçtiği adımlar (ödeme adımları): **Steps**.

## Nasıl çalışır

`Accordion` bir kez çalışır. `items`'ı bir kez okur ve her öğe için bir blok çizer: başlık düğmesini taşıyan bir
başlık (`<h3>`) ve içeriği taşıyan bir panel. `items` dizisini sonradan değiştirmek listeyi yeniden çizmez; bölümlerin
kümesi değişiyorsa Accordion'ı bir `<If>` / anahtarlı dal içinde çiz ki yenisi kurulsun.

Hangi bölümlerin açık olduğu iç bir sinyalde (anahtarlardan oluşan bir küme) durur. Bir bölümün anahtarı `id`'sidir;
`id` yoksa sıra numarasıdır. `open` yalnızca başlangıç durumudur: bir kez okunur, sonra durumu Accordion yönetir.
Başlığa tıklamak o anahtarı açar ya da kapatır; `multiple` yoksa önce diğer bütün anahtarlar atılır, yani en fazla bir
bölüm açık olur. `multiple` her tıklama anında okunur; değişen bir getter olabilir.

Açmak ve kapatmak yalnızca zaten var olan elementlerin sınıflarını ve özniteliklerini değiştirir: öğe `is-open` alır,
başlık düğmesi `aria-expanded`'ı günceller, panel `inert`'i kazanır ya da kaybeder. Her bölümün içeriği, kapalılar da
dahil, Accordion oluşturulurken yaratılır; kapalı panel sıfır yüksekliğe katlanır (CSS grid satırı `0fr` → `1fr`,
canlanan budur) ve `inert` olur, yani odaklanamaz, tıklanamaz. Dolayısıyla kapalı bir paneldeki bileşenler zaten
çalışıyordur; bir bölüm ağır veri yüklüyorsa yüklemeyi açıldığında başlat (`onToggle`) ya da bir `<If>` arkasına koy.

Her başlık düz bir `ListRow` düğmesidir: öğenin `icon`'u başa, `title` ve `subtitle` ortaya (uzun başlıklar alt satıra
iner, kayan yazıya dönüşmez), ok sona gelir. Ok bir `Chevron` parçasıdır; düğmenin `aria-expanded` değerini izler ve bölüm
açılınca döner.

## Prop'lar

- `items` — bölümler; `{ id?, title, subtitle?, icon?, content, disabled? }` nesnelerinden oluşan dizi. `title` ve
  `subtitle` metin ya da düğümdür; `icon` `march/icons`'tan bir ikon nesnesi, ikon adı ya da düğümdür (vurgu renginde
  çizilir); `content` gövdedir (düğüm, metin ya da fonksiyon). `disabled: true` başlığı açılamayan, ok tuşlarının
  atladığı devre dışı bir düğme yapar. Bir kez okunur.
- `multiple` — `true` aynı anda birden çok bölümün açık olmasına izin verir. Varsayılan `false`: bir seferde bir tane.
- `open` — başta açık olan bölümler, `id` ya da sıra numarasıyla (`[0]`, `["shipping"]`). Varsayılan: hepsi kapalı.
  Reaktif değildir, dışarıdan denetlenmez.
- `variant` — `"separated"` (varsayılan): her bölüm çerçeveli, gölgeli ayrı bir karttır (açılınca gölge büyür),
  aralarında boşluk vardır. `"contained"`: tek çerçeveli kutu, bölümler çizgiyle ayrılır. Reaktiftir.
- `chevron` — her başlığın sonundaki işaret. `true` (varsayılan): aşağı bakan, açılınca yukarı dönen hazır ok.
  `false`: işaret yok. Bir ikon ya da metin (`chevron={plus}`, `chevron="›"`): kendi işaretin; açılınca yarım tur döner.
  `(open, item) => node` fonksiyonu: işareti her bölüm için sen çizersin; `open` bir erişimcidir, bu yüzden
  `() => (open() ? "−" : "+")` canlı kalır.
- `animated` — `false` panelleri anında açıp kapatır ve okun dönmesini durdurur (`is-static` eklenir). Varsayılan
  `true`. Sistemde "hareketi azalt" ayarı açıksa tema zaten bütün geçişleri kısaltır.
- `onToggle` — `(key, open) => void`; bir başlığa tıklandıktan sonra, tıklanan bölümün anahtarı ve yeni durumuyla
  çağrılır. Tekli kipte, başka biri açıldığı için kapanan bölüm bildirilmez.
- `class` — kök `.m-accordion`'a eklenen sınıflar. Stil için iç parçalar: `.m-acc-item` (`.is-open`), `.m-acc-btn`,
  `.m-acc-title`, `.m-acc-chev`, `.m-acc-panel`, `.m-acc-body`.
- `m:color` (ortak prop) — bütün Accordion'ın renk kapsamı; başlık ikonları onun vurgu rengini kullanır, ör.
  `m:color="brand-orange"`.

## Olaylar

Tek olay `onToggle(key, open)`'dır. Başlık tıklamaları içeride işlenir; başlıklara `onClick` bağlamazsın.

## Örnek

```tsx
import { Accordion, Badge } from "march/ui";
import { truck, refresh, shield } from "march/icons";

function ProductInfo(props: { product: { id: string; warrantyYears: number } }) {
  let $opened = 0;
  return <section>
    <p>Sections read: {$opened}</p>
    {/* several sections may stay open; "shipping" is open at first */}
    <Accordion
      multiple
      open={["shipping"]}
      variant="contained"
      onToggle={(key, open) => { if (open) $opened = $opened + 1; }}
      items={[
        { id: "shipping", icon: truck, title: "Shipping", subtitle: "2-3 business days", content: <p>Free over 50 EUR.</p> },
        { id: "returns", icon: refresh, title: "Returns", content: <p>30 days, no questions asked.</p> },
        // the title can be any node; the warranty years come from props and are read when drawn
        { id: "warranty", icon: shield, title: <span>Warranty <Badge>{props.product.warrantyYears} years</Badge></span>,
          content: <p>Covers manufacturing defects.</p> },
        { id: "recall", title: "Recall notice", content: "None", disabled: true },
      ]}
    />
  </section>;
}
```

Canlandırma olmadan + ile − arasında geçen kendi işaretin:

```tsx
<Accordion items={faq} animated={false} chevron={(open) => <b>{() => (open() ? "−" : "+")}</b>} />
```

## Erişilebilirlik ve klavye

Her başlık bir `<h3>` içinde gerçek bir `<button>`'dır; `aria-expanded` (`"true"` / `"false"`) taşır ve
`aria-controls` ile kendi paneline işaret eder. Her panel `role="region"`'dır, başlığıyla etiketlenir
(`aria-labelledby`) ve kapalıyken `inert`'tir; böylece ekran okuyucu ve Tab görünmeyen içeriği atlar. Her başlık bir
Tab durağı olarak kalır. Bir başlık odaktayken ↓ / ↑ sonraki / önceki etkin başlığa geçer (sondan başa döner), Home ve
End ilk ve son başlığa gider; Enter ve Boşluk bölümü açıp kapatır. Bir panelin içindeki iç içe Accordion kendi
tuşlarını işler, dıştakinde odağı oynatmaz.

## Sık yapılan hatalar

- `open={$ids}` ile Accordion'ı dışarıdan yöneteceğini sanmak: yalnızca başlangıcı belirler. Bir bölümü koddan açmak
  için Accordion'ı yeni bir `open` ile yeniden kur (anahtarlı dal) ya da `open`'ı sinyal kabul eden Disclosure'ları alt
  alta diz.
- `items`'ı değiştirip yeni bölümlerin çıkmasını beklemek: liste bir kez okunur.
- Öğelere `id` vermeyip sonra sıralarını değiştirmek: anahtarlar sıra numarası olur, `open` ve `onToggle` konumlara
  bakar.
- Her `content`'e pahalı bir bileşen koymak: kapalı bölümler dahil hepsi aynı anda çalışır.
- Sayfaya uymayan başlık düzeyi: başlıklar her zaman `<h3>`'tür; Accordion'ı bir `<h2>`'nin altına yerleştir.
