`mockRequested()` tek bir soruyu yanıtlar: "bu çalıştırma mock arka ucu kullanmalı mı?". Uygulama `march dev --mock` ile
başlatıldıysa ya da sayfa adresinde `?mock` varsa true döner. Mock'u geliştirmede kodu değiştirmeden açmak, canlıda kapalı
tutmak için kullan.

## Ne zaman kullanılır

- Mock'u yalnızca istenince başlatmak: `if (mockRequested()) net.mock(...)`.
- Demolar ya da hata bildirimleri için uygulamayı mock veriyle açan bir bağlantı paylaşmak (adrese `?mock` ekle).
- Güvenlik anahtarı olarak değil: bir sayfaya herkes `?mock` yazabilir; gerçek veriyi korumak için kullanma.

## Nasıl çalışır

Her çağrıldığında iki yere bakar ve bir boolean döndürür:

- `globalThis.MARCH_MOCK`: March geliştirme derlemesi `--mock` ile başlatılınca bunu tanımlar; doğru kabul edilen her değer
  sayılır.
- Sayfanın sorgu metni: `?mock`, `?mock=1` ya da `?mock=true` (sonraki parametre olarak da, `?lang=en&mock` gibi).
  `?mock=0` ya da `?mock=false` sayılmaz.

Tarayıcı dışında (Node) `location` yoktur; yalnızca `MARCH_MOCK` önemlidir. Fonksiyon değerleri çağrı anında okur;
ucuzdur ve reaktif değildir.

## Dönüş değeri

Mock istendiyse `true`, değilse `false`.

## Örnek

```ts
import { net } from "march/net";
import { mockRequested, crud } from "march/net/mock";

// main.ts: mock the API only in `march dev --mock` or at https://localhost:5173/?mock
if (mockRequested()) {
  net.mock({
    ...crud("/api/todos", [{ id: "1", title: "Try March", done: false }]),
  }, { delay: [60, 200] });
}
```

## Sık yapılan hatalar

- Yalnızca bu denetim için `march/net/mock`'u üretim giriş kodunun başında içe aktarmak: `if`'in içinde dinamik `import()`
  kullan; böylece mock kodu her ziyaretçiye gönderilmez.
- Mock'u kendiliğinden açmasını beklemek: yalnızca isteği bildirir; `net.mock(...)`'u sen çağırırsın.
- Sayfa geçişinden sonra ona güvenmek: sorgu metni çağırdığın anda okunur; başlangıçta çağır.
