`morphPath(el, to, options?)`, bir SVG `<path>`'ini şu anki şeklinden yeni bir şekle canlandırır: hedef `d` metnini verirsin,
o her karede elemanın `d` özniteliğini yeniden yazar ve tam olarak `to`'da biter. Daire yıldıza, dalga düz çizgiye, bir logo
başka bir logoya dönüşür. `morphIcon`'un altındaki motordur ve ortak saatte çalışır; yani genel hız, "hepsini durdur" ve
azaltılmış hareket geçerlidir.

## Ne zaman kullanılır

- Herhangi iki şekil arasında bir yolu diğerine çevirmek: **morphPath**.
- Yerleşik ikonlar (play, pause, menu, close...) arasında geçmek: **morphIcon**.
- Bir çizgiyi yazılıyormuş gibi çizmek: **drawPath**.
- Bir HTML elemanının (SVG yolu değil) kırpma dış hattını dönüştürmek: **shapeMorph**.

## Nasıl çalışır

Başlangıç şekli, çağırdığın anda elemanın `d` özniteliğinde ne varsa odur. Fonksiyon onunla `to` arasında bir karıştırıcı
kurar, 0'dan 1'e bir sayıyı canlandırır ve her karede `karıştırıcı(t)`'yi `d`'ye yazar. Karıştırmanın nasıl yapıldığı iki yola
bağlıdır:

- Aynı sırayla aynı komutlar (örneğin ikisi de `M C C C Z`): her sayı doğrudan ara değer alır; eğriler eğri kalır, hareket
  akıcı ve ucuzdur. Yay bayraklarına dokunulmaz.
- Farklı komutlar ya da farklı sayıda komut: iki yol da aynı sayıda, eşit aralıklı noktaya yeniden örneklenir (`points`,
  varsayılan 72) ve noktalar karıştırılır. Animasyonun ortasında şekil bu noktalar arasındaki düz parçalardan çizilir; yeterince
  nokta varken pürüzsüz görünür. İkisi de kapalı şekilse ikincinin başlangıç noktası, birincinin noktalarıyla hizalanacak
  biçimde döndürülür (en az yol), böylece bükülme olmaz.

Sonda `d` tam olarak `to` olur; son çizim yeniden örneklenmiş bir kopya değil, senin özgün verindir. Yeniden örnekleme kipinde
bir yolun yalnızca en uzun alt yolu kullanılır: delikli ya da birkaç parçalı şekiller aynı komutlara sahip yollar ister.

Varsayılanlar `duration: 600` ve `easing: "in-out"`; her `animate` seçeneği çalışır (`delay`, `easing: "spring"`,
`onComplete`...). Senin `onComplete`'in, son `d` yazıldıktan sonra yine çalışır.

## Parametreler

- `el` - `<path>` elemanı (`d` özniteliği olan herhangi bir eleman).
- `to` - hedef yol verisi metni.
- `options` - `AnimateOptions` ve `points` (yeniden örnekleme sayısı, varsayılan 72).

## Dönüş değeri

Zaten oynayan bir `Playback`. Diğerleri gibi duraklat, ters çevir ya da iptal et. İptal edilen morph, `d`'yi o andaki yerinde bırakır.

## Örnek

```tsx
import { morphPath } from "march/motion";

const SQUARE = "M20 20 H80 V80 H20 Z";
const CIRCLE = "M50 15 A35 35 0 1 1 49.9 15 Z";

function ShapeButton() {
  let path: SVGPathElement | undefined;
  let $round = false;
  const toggle = () => {
    $round = !$round;
    morphPath(path!, $round ? CIRCLE : SQUARE, { duration: 500, easing: "spring" });
  };
  return <button on:click={toggle} aria-pressed={$round}>
    <svg viewBox="0 0 100 100" width="64" height="64">
      <path ref={(el) => { path = el; }} d={SQUARE} fill="currentColor" />
    </svg>
  </button>;
}
```

## Sık yapılan hatalar

- `d`'si olmayan bir elemanda çağırmak: başlanacak bir şey yoktur, hedefte başlar ve hiçbir şey kıpırdamaz. Önce `d`'yi ayarla.
- Morph çalışırken işaretlemenin `d`'yi tepkisel olarak yeniden yazmasına izin vermek: ikisi özniteliği çekiştirir.
- Yapıları farklıyken delikli ve adalı şekillerin (bir "O" harfi, parçalı bir logo) bütün olarak dönüşmesini beklemek: yalnızca
  en uzun alt yol yeniden örneklenir. İkisini de aynı komutlarla çiz.
- Küçük bir ikon için `points`'i çok yükseltmek: her karede zaman harcar, gözle görünür kazanç sağlamaz.
