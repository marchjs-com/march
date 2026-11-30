`tilt`, bir öğeyi fiziksel bir kart gibi imlece doğru 3B olarak yatırır. İşaretçi öğenin üzerinde hareket ederken öğe yatay
ve dikey eksenlerde birkaç derece döner, işaretçi ayrılınca yeniden düze yumuşakça döner. Bir `use:` eylemidir: öğeye
eklersin, dinleyicileri kendisi temizler. Ayrıca işaretçi konumunu iki CSS değişkeni olarak yayınlar; böylece kartın
üzerinde hareket eden bir parıltı çizebilirsin.

## Ne zaman kullanılır

- Üzerine gelince elle tutulur hissettirmesi gereken kartlar, ürün görselleri ve çağrı kutuları (masaüstü ve kalem).
- Öğeyi döndürmeden imlece doğru azıcık çekmek: `magnet`.
- İmleç hareket ederken farklı derinlikteki katmanları kaydırmak: `hoverParallax`.
- Büyük metin bloklarında ya da formlarda kullanma; dönüş küçük yazıyı bulanıklaştırır ve okunmaz yapar.

## Nasıl çalışır

Öğe üzerindeki her `pointermove` olayında öğenin kutusunu okur ve işaretçinin genişlik ile yüksekliğe oranla nerede
olduğunu hesaplar: -0,5 (sol / üst kenar) ile 0,5 (sağ / alt kenar) arası. Şunları satır içi yazar:

- `transform: perspective(Ppx) rotateX(...) rotateY(...)`: dikey konum X ekseni çevresinde (üst kenar uzaklaşır), yatay
  konum Y ekseni çevresinde yatırır; kenarda en çok `max` derece;
- `--m-tilt-x` ve `--m-tilt-y`: işaretçinin kutu içindeki konumu yüzde olarak (`0%` .. `100%`); parıltı için, örneğin
  `background: radial-gradient(circle at var(--m-tilt-x) var(--m-tilt-y), #fff4, transparent 60%)`.

İşaretçi ayrılınca satır içi dönüşüm silinir ve 300 ms'lik bir animasyon öğeyi son eğiminden durağan haline taşır. Bu bırakma
animasyonu doldurma (fill) tutmaz; böylece eğim bir sonraki seferde yeniden çalışır ve hiçbir şey takılı kalmaz. İşaretçi
geri girerse bırakma hemen iptal edilir ve işaretçiyle devam edilir.

Azaltılmış hareket açıksa eylem hiçbir şey yapmaz: ne eğim ne değişken. Seçenekler bir kez okunur.

Eylem `transform` özelliğini satır içi yazar; aynı öğeye kendi `transform` değerini verme (bir sarmalayıcıya ver).

## Seçenekler

`use:tilt` bir nesne alır; sayı kabul etmez:

- `max` - kenarlardaki en büyük dönüş (derece). Varsayılan 8.
- `perspective` - CSS perspektifi (piksel); sayı küçüldükçe 3B etki güçlenir. Varsayılan 800.

Değer verilmezse (`use:tilt`) ikisi de varsayılandır.

## Örnek

```tsx
import { tilt } from "march/motion";

function PricingCard(props: { name: string; price: string }) {
  return <article
    class="card"
    use:tilt={{ max: 10, perspective: 900 }}
    style="position: relative; transform-style: preserve-3d; border-radius: 16px; padding: 24px; overflow: hidden"
  >
    {/* The glare follows the pointer through the CSS variables the action writes. */}
    <div style="position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle at var(--m-tilt-x, 50%) var(--m-tilt-y, 50%), rgb(255 255 255 / .25), transparent 55%)" />
    <h3>{props.name}</h3>
    <p>{props.price}</p>
  </article>;
}
```

## Sık yapılan hatalar

- Aynı öğede hem `tilt` hem kendi CSS `transform`'unu (ya da `magnet`, `drag` gibi `transform` yazan başka bir eylemi)
  kullanmak: birbirini ezer. Bunun yerine iki öğeyi iç içe koy.
- Dokunmatik eğim beklemek. Öğe üzerindeki işaretçi hareketini dinler; dokunmatik ekranda üzerine gelme olmadığı için
  çoğunlukla fare ve kalemde işe yarar.
- Çok büyük `max` (yaklaşık 15'in üstü): içerik gerilir ve yazı okunmaz olur.
