`drawDigits(box, text)` bir sayıyı (ya da herhangi kısa bir metni) hiç hareket olmadan, karakter başına bir küçük hücre olarak bir
öğenin içine yazar. Bir kilometre sayacının (odometer) ilk çizimidir: `rollDigits`'in sonradan animasyonladığı hücre yapısının
aynısıdır; bu yüzden `drawDigits` ile başlayıp `rollDigits` ile güncellenen bir sayaçta yalnızca değişen karakterler döner.
Animasyonlu sayaçların (landing `Counter`, social `CountRoll`) arkasında kullanılan yapıdır.

## Ne zaman kullanılır

- Dönen sayaçta ilk değer ya da azaltılmış hareket açıkken değer: **drawDigits**.
- Bir değerden diğerine hareketle geçiş: **rollDigits** (aynı modül).
- İki sayı arasında akıcı sayım (metin her karede değişir): `animateValue` ve metni kendiniz yazın.
- Sayfadaki sıradan bir sayı: düz metin.

## Nasıl çalışır

`box.replaceChildren(...)` ile `box` içindeki her şey, `text`'in her karakteri (kod noktasına göre) için bir `<span>` ile değiştirilir.
`0-9` rakamları `m-roll-d` sınıfını, diğer karakterler (virgül, nokta, para birimi, boşluk) `m-roll-s` sınıfını alır. Modül `digits.css`
stil dosyasını içe aktarır; hücreler hizalanır (rakamlar tablo rakamlarıdır) ve alan dönme animasyonuna hazır olur. Hiçbir animasyon
çalışmaz; durdurulacak bir şey ve azaltılmış hareketin etkileyeceği bir şey yoktur.

## Parametreler

- `box` (`HTMLElement`): hücreleri tutacak kapsayıcı; önceki içeriği silinir.
- `text` (string): çizilecek metin, örneğin `"1,204"` ya da `"$9.90"`.

## Örnek

```tsx
import { drawDigits, rollDigits } from "march/motion";
import { effect } from "march";

function Visitors(props: { count: number }) {
  let box!: HTMLElement;
  let shown = "";

  // First paint without motion, later changes roll only the digits that differ
  const show = (n: number) => {
    const text = n.toLocaleString("en-US");
    if (!shown) drawDigits(box, text);
    else rollDigits(box, shown, text, { up: text >= shown });
    shown = text;
  };

  effect(() => show(props.count));

  return <span bind:this={box} aria-label={String(props.count)} role="img" />;
}
```

## Sık yapılan hatalar

- Yardımcı teknolojilerin hücreleri tek bir sayı gibi okumasını beklemek: rakamlar ayrı öğeler olduğu için kapsayıcıya
  `aria-label` (ya da yanında erişilebilir bir metin) verin.
- Bir animasyonun her adımında `drawDigits` çağırmak: her seferinde hücreleri yeniden kurar; yalnızca ilk çizim ve azaltılmış hareket
  için kullanın.
- Uzunluğu her seferinde değişen yerele göre biçimlenmiş bir metin vermek: uzunluk değişimi tüm hücreleri döndürür.
