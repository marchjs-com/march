`rollDigits`, bir sayı değişimini mekanik bir kilometre sayacı gibi canlandırır: yalnızca değişen karakterler döner;
eskisi dışarı, yenisi içeri kayar. `1,204 → 1,205` yalnızca son basamağı oynatır; `1,999 → 2,000` her basamağı döndürür.
March'ın animasyonlu sayaçlarının (`CountRoll`, `Counter`) arkasındaki motordur ve kendi sayı gösterimleriniz için dışa
açılmıştır.

## Ne zaman kullanılır

- Kendiniz çizdiğiniz canlı sayaç, fiyat, skor ya da zamanlayıcı: bir kapsayıcı öğeye **rollDigits**.
- Aynı etkiye sahip hazır bileşen: `CountRoll` ya da `Counter`; bunlar sizin yerinize bunu çağırır.
- 0'dan hedefe sayarak çıkan sayı: ara sayıları `animateValue` ya da `tween` yazar.

## Nasıl çalışır

Metin, karakter başına bir `<span>` hücresi olarak çizilir (rakamlar için `.m-roll-d`, ayraç ve işaretler için
`.m-roll-s`). `rollDigits(box, from, to, options)`, `box`'ın içeriğini `to`'nun hücreleriyle değiştirir. `from` ve `to`
aynı uzunluktaysa karakteri aynı olan hücrelere dokunulmaz; diğer her hücre bir yuvaya sarılır, eski karakterin bir
kopyası (hayalet) dışarı kayar, yenisi `back` yavaşlamasıyla içeri kayar. Uzunluklar farklıysa her yeni hücre
içeri döner (dışarı giden kopya olmadan), çünkü karakterler artık aynı basamak değerinin altında durmaz. Hücreler sondan hizalanır; son rakam hep ilk döner: her
hücrenin gecikmesi sola doğru `stagger` ms artar. Yön `up`'a bağlıdır: sayı büyüdüyse rakamlar yukarı, küçüldüyse
aşağı hareket eder. Animasyonlar hareket motorunda çalışır (genel hız ve duraklatma geçerlidir). Modül `digits.css`'i
içe aktarır; hücrelere tabular yerleşim verir, komşular titremez.

`drawDigits(box, text)`, ilk boyama ya da azaltılmış hareket için hareketsiz sürümdür.

## Parametreler

- `box` — kapsayıcı öğe; çocukları değiştirilir.
- `from`, `to` — eski ve yeni metin (zaten biçimlendirilmiş: `"1,204"`, `"$9.50"`).
- `options.up` — `true` (varsayılan) yukarı, `false` aşağı döner.
- `options.duration` — rakam başına ms, varsayılan 320.
- `options.stagger` — sağdan itibaren hücre başına ek gecikme, varsayılan 24 ms.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { effect } from "march";
import { rollDigits, drawDigits, reducedMotion } from "march/motion";

function Views(props: { count: number }) {
  let box: HTMLElement;
  let last = props.count;
  const fmt = (n: number) => n.toLocaleString("en-US");
  // the first paint comes from the JSX below; every later change rolls
  effect(() => {
    const next = props.count;
    if (!box) return; // the element does not exist yet on the first run
    if (reducedMotion()) drawDigits(box, fmt(next));
    else rollDigits(box, fmt(last), fmt(next), { up: next >= last });
    last = next;
  });
  return <span bind:this={box} class="views" aria-label={fmt(props.count)}>{fmt(props.count)}</span>;
}
```

## Sık yapılan hatalar

- `from` için biçimlendirilmemiş, `to` için biçimlendirilmiş sayı vermek: uzunluklar farklı olur ve her şey içeri döner.
- Erişilebilir metni unutmak: hücreler ayrı span'lardır; tam değeri `aria-label`'a ya da görsel olarak gizli metne
  koyun.
- Korunmasını istediğiniz başka çocukları olan kapsayıcıda çağırmak: onlar değiştirilir.
