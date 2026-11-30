`serialize(layout)`, bir düzeni saklanmaya hazır **düz JSON verisi** olarak döndürür: içinde başka hiçbir şey olmayan
`{ v, seq, max, root }`'un derin kopyası. `DockLayout` bunu `<persist>:layout` altında yazar.

## Ne zaman kullanılır

Bir düzeni `localStorage`'a, dosyaya, veritabanına ya da URL'ye kaydetmeden önce ve "bu düzeni şu adla kaydet" özelliği için.
Geri dönüş yolu `restoreLayout`'tur.

## Parametreler

- `layout`: `DockTree`.

## Dönüş değeri

Asıl düzenle hiçbir şey paylaşmayan yeni bir `DockTree` nesnesi; sonradan birine yapılan düzenleme diğerini etkilemez.
Yalnızca sayı, metin, boolean, `null` ve bunların dizi ve nesnelerini içerir; `JSON.stringify` çalışır.

## Örnek

```ts
import { serialize, restoreLayout } from "march/app-ui";

const text = JSON.stringify(serialize(layout));
localStorage.setItem("my-layout", text);

// next visit
const saved = JSON.parse(localStorage.getItem("my-layout") ?? "null");
const back = restoreLayout(saved, panelDefs) ?? defaultLayout;
```

## Sık yapılan hatalar

- Düzeni `restoreLayout` olmadan geri yüklemek: kayıt artık var olmayan panellerin adını taşıyor olabilir.
- Türetilmiş piksel dikdörtgenlerini saklamak: yalnızca ağaç kaydedilir, pikseller yeniden hesaplanır.
