`Picture`, March bileşenlerinin "bir kapak", "bir logo" ya da "bir görsel" kabul ettiği her yerde kullandığı görsel
öğesidir: kart kapağı, proje küçük resmi, avatar benzeri bir yuva. Böyle bir yuva ya düz bir resim nesnesi
(`{ src, alt, width, height, srcset, sizes, loading }`, bir API'nin döndürdüğü türden veri) ya da kendi kurduğun bir
düğüm alır. Picture nesneyi düzgün davranan bir `<img>`'ye çevirir (tembel yüklenir, ana iş parçacığı dışında çözülür,
boyutu ayrılır ki sayfa zıplamasın), düğümü ise değiştirmeden döndürür. Onu doğrudan, daha iyi varsayılanlı bir
`<img>` olarak da kullanabilirsin.

## Ne zaman kullanılır

- Veriden gelen bir görseli göstermek ya da kendi bileşeninde "bir görsel ya da kendi düğümüm" kabul etmek:
  **Picture**.
- Tek bir adresten görsel *ve* video *ve* ses ya da önizleme penceresi: **Media** / `openMedia`.
- İçeriğin arkasında süs amaçlı arka plan görseli ya da videosu: **Overlay**.
- Yedek olarak baş harfleri olan bir kişi fotoğrafı: **Avatar**.

## Nasıl çalışır

`Picture` bir kez çalışır. `source` bir düğümse (resim nesnesi olmayan herhangi bir şey) olduğu gibi döner ve başka
hiçbir prop kullanılmaz. Değilse öznitelikleri prop'lardan, yoksa `source`'un alanlarından gelen tek bir
`<img class="m-picture">` döndürür: verdiğin prop nesnedeki aynı alana üstün gelir.

- `src` ve `alt` sinyal alabilir ve yerinde güncellenir; diğer öznitelikler bir kez yazılır.
- Varsayılan olarak görsel `loading="lazy"` ve `decoding="async"` taşır. `loading="eager"` tembel yüklemeyi kaldırır
  ve `fetchpriority="high"` ekler: bunu kullanıcının ilk gördüğü görsel (açılış görseli) için kullan, aşağıdakiler
  için asla.
- `width` ve `height` öznitelik olarak yazılır; dosya gelmeden tarayıcı doğru kutuyu ayırır. Stil dosyası görseli
  `max-width: 100%; height: auto` tutar, kapsayıcısından taşmaz.
- `fit="cover"` / `"contain"` görselin üst öğesinin kutusunu o `object-fit` ile doldurmasını sağlar (`width` ve
  `height` %100). Üst öğenin bir boyutu olmalıdır.
- Dosya yüklenemezse `onError` çağrılır ve `fallback` verilmişse `<img>`, yedeği taşıyan ve `alt` ile adlandırılan bir
  `<span class="m-picture-fallback" role="img">` ile değiştirilir. Bu değişim kalıcıdır.
- `alt` her zaman yazılır; ne prop ne nesne bir değer veriyorsa `""` olur.

## Prop'lar

- `source` — bir resim nesnesi ya da düğüm. Düğüm değiştirilmeden döner.
- `src` — görsel adresi; sinyal alabilir.
- `alt` — alternatif metin; `""` görseli süs olarak işaretler. Sinyal alabilir.
- `width` / `height` — piksel cinsinden doğal boyut; yeri ayırır.
- `srcset` / `sizes` — duyarlı kaynaklar ve görüntülenme genişlikleri (`<img>` öznitelikleri).
- `loading` — `"lazy"` (varsayılan) ya da `"eager"` (ayrıca `fetchpriority="high"`).
- `fit` — üst öğenin kutusunu doldurmak için `"cover"` ya da `"contain"`. Varsayılan: doğal boyut, kutudan geniş
  değil.
- `fallback` — görsel yüklenemezse yerine gösterilen metin ya da düğüm.
- `class` — `<img>`'ye eklenen sınıflar. Diğer öznitelikler (`id`, `draggable`, `data-*`) ona geçer.

## Olaylar

- `onLoad(event)` — görsel yüklendi.
- `onError(event)` — görsel yüklenemedi (yedek gösterilmeden önce çağrılır).

## Örnek

```tsx
import { Picture, type PictureSource } from "march/ui";

// a card that takes data or a ready node for its cover
function ProjectCard(props: { cover: PictureSource | Node; title: string }) {
  return <article class="project">
    <div class="project-cover">
      <Picture source={props.cover} fit="cover" fallback="No preview" />
    </div>
    <h3>{props.title}</h3>
  </article>;
}

// the first image on the page: load it at once
const Hero = () => <Picture src="/media/hills.jpg" alt="Hills at dusk" width={1600} height={900}
  srcset="/media/hills-800.jpg 800w, /media/hills.jpg 1600w" sizes="100vw" loading="eager" />;
```

## Erişilebilirlik ve klavye

`alt` her zaman vardır: görselin ne gösterdiğini anlat ya da aynı şeyi zaten söyleyen metnin yanında süsse `""`
ver. Yedek aynı metni erişilebilir adı olarak korur. Picture odaklanmaz; tıklanacaksa bir bağlantıya ya da düğmeye
sar. Ayrılan genişlik ve yükseklik görseller yüklenirken içeriğin kaymasını önler.

## Sık yapılan hatalar

- Üst öğesinin yüksekliği olmayan bir görselde `fit="cover"` kullanmak: üst öğe görselin kendi yüksekliğine çöker.
- Her yerde `loading="eager"` kullanmak: önemli olan görseli yavaşlatır. Yalnız ilk görünen görsel için.
- `width` ya da `srcset`'in sonradan değişmesini beklemek: yalnız `src` ve `alt` canlıdır.
- Düğümle birlikte başka prop'lar vermek: `source`'ta düğüm varsa diğer her prop yok sayılır.
