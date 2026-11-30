`ExplodedView` içine aldığı içeriği, bir kullanım kılavuzundaki parçalarına ayrılmış çizim gibi ayırır ve yeniden
birleştirir. İçeriği 3B olarak eğer ve parçalarını ad etiketli, havada duran plakalar halinde kaldırır; böylece
izleyen kişi bir bileşenin nelerden yapıldığını görür: bir gönderi kartının avatarı, metni ve beğeni düğmesi ya da tek
bir düğmenin gölgesi, zemini, içeriği ve odak halkası. Hiçbir şey iki kez çizilmez: ekrandaki elementlerin kendileri
hareket eder; durumları, odakları ve dinleyicileri olduğu gibi kalır.

## Ne zaman kullanılır

- Bir bileşenin nasıl kurulduğunu anlatan belgeler, tasarım sistemi sitesi ya da tanıtım turu.
- Bir bileşen inceleyicisi: kullanıcı bir plakaya basarak o parçayı seçsin (`onPick`) ve vurgulansın (`active`).
- İki durumu yan yana göstermek ya da bir bileşenin kendi geçişlerini canlandırmak: bu o değildir; bileşenin kendisini
  ya da hareket API'lerini kullan.

## Nasıl çalışır

ExplodedView'in `parts`'a göre seçilen iki kipi vardır:

- **Parça kipi** (`parts` verildi): içerikte bir parçanın `selector`'ıyla eşleşen her element, kesikli kenarlı ve
  gölgeli bir plaka olur ve üstünde durduğu plakanın `level` adım üstüne kalkar; plaka içindeki plaka onun da üstüne
  çıkar. `label`'ı olan parça bir ad etiketi alır.
- **Katman kipi** (`parts` yok): tek bir element (ilk alt öğe ya da `target`'ın seçtiği) katmanlarına ayrılır: gölge,
  zemin, içerik ve odak halkası. Gölge, zemin ve halka plakaları elementin hesaplanmış gölgesini, arka planını,
  kenarlığını ve yarıçapını kopyalayan düz kutulardır; elementin kendisi içerik plakası olur. İçeriğin geri kalanı
  soluklaşır.

`open` doğru olunca plakalar `data-m-xv` öznitelikleriyle işaretlenir (sınıf değil; böylece sınıfını yeniden yazan bir
bileşen işaretleri korur), ölçülür ve kutu eğilirken (`rotateX` / `rotateZ`) CSS `translate` ile kaldırılır; yanlış
olunca indirilir ve yere inince işaretler silinir. Ayrıkken içerik `fit`'e göre küçültülür ve kutu, eğik yığın
komşularının üstüne binmesin diye kenar boşlukları alır. Ayrıkken içeriğin, `parts` / `target`'ın değişmesi ya da bir
yeniden boyutlanma yeni bir ölçüm başlatır. MutationObserver, boyut gözlemcisi ve zamanlayıcı bileşenle birlikte
temizlenir.

## Prop'lar

- `open` / `bind:open` — ayrık (`true`) ya da birleşik. Bir değer, sinyal ya da erişimci. Varsayılan `false`.
  ExplodedView onu kendisi hiç değiştirmez: açıp kapatan sensin.
- `parts` — `{ selector, label?, id?, level? }[]`; reaktif. `id` (varsayılan: etiket, yoksa seçici) `onPick`'in
  bildirdiği ve `active`'in karşılaştırdığı değerdir; `level` (varsayılan 1) plakanın kaç adım kalkacağıdır.
- `target` — katman kipi: ayrılacak elementin seçicisi. Varsayılan: içeriğin ilk elementi.
- `layers` — katman kipi: `{ shadow?, surface?, content?, ring? }`; her katman için bir ad ya da dışarıda bırakmak için
  `false`. Varsayılanlar: Gölge, Zemin, İçerik, Odak halkası (çevrilir). Gölge plakası yalnızca elementin gölgesi varsa
  görünür.
- `tags` — `false` ad etiketlerini gizler. Varsayılan `true`.
- `gap` — iki plaka arası px. Varsayılan `26`.
- `tilt` — derece olarak `{ x?, z? }`: `x` geriye yatırır (varsayılan `52`), `z` döndürür (varsayılan `-30`, sağdan
  sola sayfalarda aynalanır).
- `fit` — ayrıkken içerik, uzun kenarı en çok bu kadar px olacak şekilde küçültülür. Varsayılan `420`; `false`: asla.
- `motion` — `"smooth"` (varsayılan), `"spring"` (biraz taşar), `"none"` ya da `false` (anında).
- `active` — seçili gösterilecek plakanın kimliği (düz vurgu çizgisi); reaktif. Katman kipinde kimlikler `"shadow"`,
  `"surface"`, `"content"`, `"ring"`'dir.
- `label` — ayrıkken erişilebilir ad. Varsayılan "Exploded view" (çevrilir: "Parçalarına ayrılmış görünüm").
- `class` — köke (`.m-xv`) eklenen sınıf.
- `children` — ayrılacak içerik.

## Olaylar

`onPick(id, element)` ayrıkken bir plakaya basılınca çağrılır. Bu sırada basışlar içeriğe ulaşmaz: içerideki bir
düğmeye tıklamak onun işleyicisini çalıştırmaz, yalnızca plakayı seçer.

## Örnek

```tsx
import { ExplodedView, PostCard, Toggle, Badge, type Post } from "march/ui";

function HowAPostIsBuilt(props: { post: Post }) {
  let $apart = false;
  let $picked: string | null = null;
  return <div class="anatomy">
    <Toggle bind:value={$apart} label="Take it apart" />
    <ExplodedView bind:open={$apart} active={$picked} onPick={(id) => { $picked = id; }}
      parts={[
        { selector: ".m-avatar", label: "Avatar" },
        { selector: ".m-post-body", label: "Text" },
        { selector: ".m-like", label: "LikeButton", level: 2 },
      ]}>
      <PostCard post={props.post} />
    </ExplodedView>
    {/* the part chosen on the plates */}
    <Badge>{$picked ?? "Press a plate"}</Badge>
  </div>;
}
```

## Erişilebilirlik ve klavye

Birleşikken ExplodedView hiçbir şey eklemez: içerik önceki kadar erişilebilirdir. Ayrıkken kök, `label` ile
adlandırılmış bir `group` olur; hayalet plakalar ve ad etiketleri içeriğin söylediğini tekrar ettikleri için yardımcı
teknolojiden gizlenir. Klavye odağı içerikte kalır; plakalar işaretçiyle seçilir. Hareket CSS geçişleridir, bu yüzden
azaltılmış hareket ayarı onu anında yapar.

## Sık yapılan hatalar

- Hiçbir şeyle eşleşmeyen bir seçici (bileşenin kullanmadığı bir sınıf): hiçbir plaka kalkmaz ve uyarı da gelmez.
  Bileşenin sınıflarını tarayıcının inceleyicisinde ya da belgelerindeki parça listesinde kontrol et.
- Ayrıkken içeriğin kullanılabilir kalmasını beklemek: basışlar yalnızca plaka seçer. Kullanmak için görünümü kapat.
- `overflow: hidden` olan bir kapsayıcıya koymak: eğik yığının üstte ve yanda yere ihtiyacı vardır, kesilir.
- Kendi `translate`'ini canlandıran içeriği ayırmak: ExplodedView plakaları bu özellikle taşır; ayrıkken ikisi çatışır.
