`stagger`, birçok öğeyi hepsi aynı anda değil, dalga gibi birbiri ardına başlatmak için bir gecikme fonksiyonu üretir.
Komşular arasındaki süreyi ve dalganın nereden başladığını verirsiniz; `(i, total) => ms cinsinden gecikme`
döndürür; bunu `animate()`'in ya da bir zaman çizelgesi adımının `stagger` seçeneğine geçirirsiniz.

## Ne zaman kullanılır

- Liste, ızgara ya da satırdaki öğelerin sırayla girmesi veya tepki vermesi gerekiyorsa: **stagger**.
- Listeyi hazır bir ön ayarla sokmak istiyorsanız: `staggerIn(items, { preset: "rise" })`; bunu kullanır.
- Zamanla eklenen ya da çıkarılan öğeler: `animateList`; tek öğe için sabit gecikme: `delay` seçeneği.

## Nasıl çalışır

`stagger(each, options)` bir fonksiyon döndürür. `total` öğe arasından `i` dizinli öğe için o öğenin başlangıç noktasına
ne kadar uzak olduğunu hesaplar ve bu uzaklığı `each` ms ile çarpar (artı isteğe bağlı `start`). Hiçbir öğeye
dokunmaz; animasyon motoru onu animasyonun her hedefi için çağırır. `animate(targets, …)` ile `total` hedef sayısıdır;
bu yüzden onu nadiren kendiniz verirsiniz. Uzaklık, listede adım sayısıdır (`from: "start"` 0, 1, 2 … verir); `grid`
ile hücre cinsinden düz çizgi uzaklığıdır, dalga daire biçiminde yayılır.

## Parametreler

- `each` — komşular arası ms, varsayılan 40.
- `options.from` — dalganın başladığı yer: `"start"` (varsayılan), `"end"`, `"center"`, `"edges"` (iki uçtan ortaya),
  ya da bir dizin sayısı.
- `options.grid` — `[sütun, satır]`: gecikme ızgaradaki uzaklıkla artar (dizin satır önceliklidir); `from: "center"`
  ortadaki hücreden dalga verir.
- `options.ease` — yayılımı yeniden şekillendiren yavaşlama (örneğin `"in"` ilk öğeleri birbirine yakın tutar, sonrakileri daha çok açar).
- `options.start` — her gecikmeye eklenen ms.
- `options.total` — fonksiyonu kendiniz çağırıyorsanız öğe sayısını zorlar.

## Dönüş değeri

`(i: number, total?: number) => number` fonksiyonu: `i` öğesinin gecikmesi, ms.

## Örnek

```tsx
import { animate, stagger } from "march/motion";

function Gallery(props: { photos: string[] }) {
  // a 4-column grid: the cards pop in as a ripple spreading from the centre
  const enter = (grid: HTMLElement) => {
    animate(Array.from(grid.children), [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "none" }], {
      duration: 500, easing: "back", fill: "backwards",
      stagger: stagger(60, { from: "center", grid: [4, Math.ceil(props.photos.length / 4)] }),
    });
  };
  return <div class="grid" use:enter>{props.photos.map((src) => <img src={src} alt="" />)}</div>;
}
```

## Sık yapılan hatalar

- Uzun listede büyük `each`: 100 ms ile 200 öğe 20 saniyelik bir giriştir; toplamı yaklaşık bir saniyenin altında tutun.
- Yanlış sütun sayısıyla `grid` vermek: dalga çarpık görünür. Sütunlar CSS ızgaranızla aynı olmalı.
- `fill: "backwards"`'ı unutmak: sıraları gelmeden önce öğeler son hallerinde görünür durur, sonra atlar.
