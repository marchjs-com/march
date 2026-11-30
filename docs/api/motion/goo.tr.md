`goo(el, options)`, bir öğeye **yapışkan sıvı** görünümü verir: içindeki şekiller birbirine yaklaştığında sıvı damlaları
gibi erir ve ayrılırken bir boyun uzatır. Bir düğmeden dökülen menü butonları, birleşen lekeli yükleyiciler ve imleç
izleri bu efekti kullanır. `goo` yalnızca filtreyi uygular; hiçbir şeyi hareket ettirmez. Lekeleri siz hareket
ettirirsiniz (`animate()`, sürükleme, bir sinyal); filtre kenarlarını birbirine akıtır.

## Ne zaman kullanılır

- Bir kapsayıcının içinde birbirine yakın hareket eden, aynı renkte birkaç leke için.
- İkiye "bölünen" bir düğme için.
- Tek bir öğe ya da farklı renkli lekeler için değil: efekt yalnızca tek renkli şekiller üst üste bindiğinde sıvı gibi
  okunur. Dalgalanma ve sıcak hava titremesi için `displace()`, sade bir bulanıktan netleşme için `filterBlur()`.

## Nasıl çalışır

Çağrı, öğenin hemen arkasına konan görünmez ve sıfır boyutlu bir `<svg>` içinde `bulanıklık → eşik → birleştirme`
şeklinde bir SVG filtresi kurar ve öğenin satır içi `filter` değerini ona ayarlar:

1. Bir Gauss bulanıklığı (`blur` px) her çocuğu yayar; yakın şekiller yumuşak kenarlarında üst üste biner.
2. Bir renk matrisi alfa kanalını `contrast` ile çarpar ve bir kayma çıkarır; yumuşak geçişi sert bir kenara (eşiğe)
   çevirir. İki bulanık şekil üst üste bindiğinde toplam alfa eşiği daha erken aşar; aradaki boşluk dolar: "erime" budur.
3. Orijinal sonucun üstüne geri bileştirilir; renkler keskin kalır.

Filtre sabittir: içinde hiçbir şey canlanmaz. `goo`'nun döndürdüğü fonksiyon onu kaldırır ve öğenin önceki satır içi
`filter` değerini geri koyar.

## Parametreler

- `el` (`Element`): kapsayıcı. Bir ebeveyni olmalı (filtre yanına eklenir) ve lekeler onun çocukları olmalı.
  Kapsayıcının arka planı saydam olsun: arka plan da eşiklenir.
- `options.blur` (px, varsayılan `10`): şekillerin birbirine ne kadar uzaktan uzandığı. Büyük değerler daha uzaktan
  birleştirir ve köşeleri yuvarlar; leke boyutunun bir kesri olmalıdır.
- `options.contrast` (varsayılan `20`): kenarın ne kadar sert olduğu. Düşük değerler daha yumuşak, tüylü bir yüzey verir.

## Dönüş değeri

`() => void`: filtreyi ve gizli `<svg>`'yi kaldırır, öğenin önceki `filter` değerini geri koyar.

## Örnek

```tsx
import { animate, goo } from "march/motion";

function blobs(box: HTMLElement) {
  const off = goo(box, { blur: 12, contrast: 22 });
  // Two circles drift toward each other and merge: the goo filter does the melting
  const [a, b] = Array.from(box.children);
  const opts = { duration: 1600, direction: "alternate", iterations: Infinity, easing: "in-out" } as const;
  const moveA = animate(a!, { transform: ["translateX(-40px)", "translateX(10px)"] }, opts);
  const moveB = animate(b!, { transform: ["translateX(40px)", "translateX(-10px)"] }, opts);
  // Cleanup runs when the container is removed
  return () => { moveA.cancel(); moveB.cancel(); off(); };
}

export function Metaballs() {
  return (
    <div class="box" use:blobs>
      <span class="ball" /><span class="ball" />
    </div>
  );
}
```

## Sık yapılan hatalar

- İçine metin ya da fotoğraf koymak: eşik onu bozar. Yalnızca sade, dolu şekillerde kullanın.
- Arka plan rengi olan bir kapsayıcı: o da diğerleriyle birlikte bulanıklaştırılıp eşiklenir.
- Dönen fonksiyonu unutmak: gizli `<svg>` DOM'da kalır ve eski `filter` geri konmaz.
