`onInvalidate(fn)`, başka bir katmanın `net.invalidate(prefix)` çağrılarını duymasını sağlar. Herhangi bir `Net` bir
kategoriyi ya da anahtar önekini geçersiz kıldığında (doğrudan ya da başarılı bir yazmadan sonra `invalidates: [...]`
seçeneğiyle) burada kayıtlı her fonksiyon o önekle çağrılır. March'ın kendi `Api`'si bunu, geçersiz kılınan kategoriye ait
`march/data` sorgularını yeniden getirmek için kullanır. Ağın üstünde önbellek tutan kütüphaneler için bir yapı taşıdır;
bir uygulamanın genelde ihtiyacı olmaz.

## Ne zaman kullanılır

- Yazma başarılı olunca kayıt düşürmesi gereken kendi önbelleğin ya da deponun var (IndexedDB, türetilmiş bir liste).
- `net`'in üstüne başka bir veri katmanı kuruyorsun ve aynı `invalidates` kurallarına yanıt vermesini istiyorsun.
- Uygulamada yazan çağrıya `invalidates: ["users"]` koymayı, elle durumlar için `net.invalidate("users")` kullanmayı tercih et.

## Parametreler ve dönüş değeri

- `fn` — `(prefix: string) => void`; her `invalidate` çağrısında, eşleşen `net.store` önbellek kayıtları silindikten
  sonra eşzamanlı çağrılır.
- `fn`'in kaydını silen bir fonksiyon döndürür.

Kayıt defteri geneldir ve her `Net` örneği tarafından paylaşılır: önek sana kategorinin ya da anahtarın başlangıcını
söyler, hangi `Net`'in çağırdığını değil. Aynı fonksiyonu iki kez kaydetmek etkisizdir (`Set`'te saklanır).

## Örnek

```ts
import { onInvalidate, net } from "march/net";

// Keep a local search index in step with server writes
const stop = onInvalidate((prefix) => {
  if (prefix === "documents" || prefix.startsWith("documents:")) searchIndex.clear();
});

await net.post("/api/documents", { title: "Plan" }, { invalidates: ["documents"] });   // index cleared after success

// when the feature is torn down
stop();
```

## Sık yapılan hatalar

- Bir bileşende kaydedip silmemek: fonksiyon sayfa ömrü boyunca kalır. Dönen fonksiyonu `onCleanup`'tan çağır.
- Geri çağrının değişen veriyi almasını beklemek: yalnız öneki alır; ihtiyacın olanı yeniden getir.
- `fn` içinde hata fırlatmak: hata `net.invalidate()`'ten dışarı yayılır; geri çağrı içinde yakala.
