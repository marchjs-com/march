`magnet`, işaretçi üzerindeyken öğenin **işaretçiye doğru yatmasını** sağlayan bir `use:` eylemidir (action); sanki öğeyi
bir mıknatıs çekiyormuş gibi. İşaretçi ayrılınca öğe hafif bir sallanmayla geri yaylanır. İmleç altında canlı
hissettirmesi gereken düğmelere, logolara ve kartlara uygundur.

## Ne zaman kullanılır

- Fareyi biraz izleyen bir eylem çağrısı düğmesi ya da gezinme simgesi.
- 3B eğilme için (`tilt`), farklı derinliklerde kayan katmanlar için (`hoverParallax`) ya da basma geri bildirimi için
  (`press`) değil.
- Yalnızca dokunmatik arayüzlerde: üzerine gelme olmadığı için çekilecek bir şey yoktur.

## Nasıl çalışır

İşaretçi öğenin üzerinde hareket ederken eylem, işaretçinin öğenin merkezine uzaklığını ölçer ve öğeyi bu uzaklığın
`strength` ile çarpımı kadar kaydırır (`transform: translate3d(x, y, 0)`). Güncellemeler kare başına bir yazmaya
toplulaştırılır. 100 px genişliğindeki bir öğenin kenarında, merkezden 50 px uzaktaki işaretçi, varsayılan 0,25
`strength` ile öğeyi 12,5 px kaydırır.

İşaretçi ayrıldığında öğe, bulunduğu yerden dinlenme konumuna 400 ms'de elastik bir ease-out ile döner; biraz aşar ve
oturur. Azaltılmış harekette işaretçi yok sayılır ve hiçbir şey hareket etmez. Eylemin döndürdüğü temizlik, oturma
animasyonunu iptal eder ve dinleyicileri kaldırır.

Eylem, üzerine gelinirken öğenin `transform` değerine sahiptir: aynı öğeye başka bir transform vermeyin (bunun için bir
üst sarmalayıcı kullanın).

## Seçenekler

Eylemin değeri olarak verin: `use:magnet={{ strength: 0.4 }}`.

- `strength` (sayı, varsayılan `0.25`): öğenin ne kadar takip edeceği. `0` hareket ettirmez; `0.5` işaretçi
  sapmasının yarısıdır; negatif değerler öğeyi iter.

## Örnek

```tsx
import { magnet } from "march/motion";

export function Cta() {
  return (
    // Padding gives the pointer room to pull the button before it touches the label
    <span class="cta-zone" style={{ display: "inline-block", padding: "16px" }}>
      <button class="primary" use:magnet={{ strength: 0.35 }}>Get started</button>
    </span>
  );
}
```

## Sık yapılan hatalar

- Uzaktan çekmesini beklemek: yalnızca işaretçi öğenin kendisi üzerindeyken tepki verir. Daha geniş erişim için eylemi
  daha büyük bir sarmalayıcıya koyup onun hareket etmesine izin verin.
- Aynı öğede kendi `transform` değerinizle (ya da CSS hover transform'u ile) birleştirmek: birbirini ezer.
- Küçük bir düğmede yüksek `strength`: öğe işaretçinin altından kayıp hover ile leave arasında titreyebilir. Küçük
  hedeflerde 0,15 ile 0,4 arasında tutun.
