`morphIcon(path, to, options?)`, bir SVG ikonunun şeklini yumuşakça değiştirir: oynat duraklata, hamburger menü kapatma
çarpısına, artı onay işaretine dönüşür. İki ikonu değiştirmek ya da çapraz solmak yerine tek `<path>` nokta nokta yeniden
şekillenir; ikonun kendisi canlıymış gibi hissettirir. Motorun `morphPath`'ini, yaylı bir varsayılan yumuşatmayla kullanır.

## Ne zaman kullanılır

- İkonu durumunu yansıtan bir açma/kapama düğmesi (oynat/duraklat, aç/kapat, ekle/tamam): **morphIcon**.
- Bir yolu farklı bir şekle çevirmek (herhangi iki `d` metni): bunun kullandığı alt seviye fonksiyon **morphPath**.
- Bir HTML elemanının dış hattını dönüştürmek (daireden yıldıza): **shapeMorph**.
- Animasyonsuz basit ikon değişimi: `d`'yi ya da ikonu değiştirmen yeter.

## Nasıl çalışır

`to`, **MORPH_ICONS** içindeki yerleşik şekillerden birinin adı (`"play"`, `"pause"`, `"menu"`, `"close"`, `"plus"`,
`"check"`, `"minus"`) ya da herhangi bir yol `d` metnidir. Yerleşik şekillerin hepsi aynı biçimde çizilmiştir (üç dört
noktalı çubuk); bu yüzden herhangi ikisi bozulmadan sayı sayı ara değer alır. Yol, 24 x 24 viewBox içinde dolgulu bir şekil
olmalıdır. Kendi `d`'in de çalışır: komutları mevcut yolla uyuşuyorsa doğrudan ara değer alır, uyuşmuyorsa iki yol aynı nokta
sayısına (72) yeniden örneklenip karıştırılır; bir seferlik iş için iyidir ama sallanabilir.

Mevcut şekil, çağırdığın anda elemanın `d` özniteliğinde ne varsa odur. Başlangıç yolunun bu yüzden ayarlı olması gerekir:
önce ona `d={MORPH_ICONS.play}` ver. Animasyon sonunda `d` tam olarak hedeftir. Aynı yolda daha yeni bir `morphIcon` /
`morph`, çalışanı durdurur; sonraki morph ekrandaki şekilden başlar. Varsayılanlar: `duration: 380`,
`easing: "spring-snappy"`. `animate`'in kabul ettiği her şeyi değiştirebilirsin; genel hız, "hepsini durdur" ve azaltılmış
hareket geçerlidir.

## Parametreler

- `path` - SVG `<path>` elemanı.
- `to` - bir `MORPH_ICONS` adı ya da `d` metni. Başka her metin `d` olarak kullanılır; yanlış yazılmış bir ad bozuk şekil
  çizer (`MorphIconName` tipini kullanırsan TypeScript yakalar).
- `options` - `AnimateOptions` (`duration`, `easing`, `delay`, `onComplete`, ...) ve `points` (yapısı farklı yollar için
  yeniden örnekleme sayısı; varsayılan 72).

## Dönüş değeri

Zaten oynayan bir `Playback`.

## Örnek

```tsx
import { MORPH_ICONS, morphIcon } from "march/motion";

function PlayToggle() {
  let $playing = false;
  let path: SVGPathElement | undefined;
  const toggle = () => {
    $playing = !$playing;
    // the same <path> turns into the other shape
    morphIcon(path!, $playing ? "pause" : "play");
  };
  return <button aria-label={$playing ? "Pause" : "Play"} on:click={toggle}>
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
      <path ref={(el) => { path = el; }} d={MORPH_ICONS.play} />
    </svg>
  </button>;
}
```

## Sık yapılan hatalar

- `d`'si olmayan ya da ilgisiz bir yoldan başlamak: ilk kareler sıçrar. Önce `d`'yi bir `MORPH_ICONS` değerine ayarla.
- İşaretlemede `d`'yi tepkisel ayarlayıp (`d={$playing ? ... }`) bir de `morphIcon` çağırmak: ikisi özniteliği
  çekiştirir. İlk çizimden sonra `d`'nin sahibi `morphIcon` olsun.
- Erişilebilir etiketi unutmak: animasyon süstür, düğmenin yine `aria-label`'ı gerekir (etiket yola değil düğmeye aittir).
- Çizgi (stroke) tabanlı ikon kullanmak: yerleşik şekiller dolgulu dış hatlardır; `fill="currentColor"` kullan.
