`normalizeErrors(options?)`, başarısız isteklere öngörülebilir bir biçim veren bir middleware'dir. Arka uçlar doğrulama
sorunlarını farklı biçimlerde bildirir (`{ errors: {...} }`, `{ fields: {...} }`). Bu middleware hata yanıtının
gövdesinde bu iki özelliği arar ve sonucu `error.context.fields`'e kopyalar; böylece bir form sunucu ne adlandırırsa
adlandırsın alan mesajlarını hep tek yerden okur. Ayrıca herhangi bir hatayı tek bir fonksiyonda yeniden yazmana izin verir.

## Ne zaman kullanılır

- Sunucu tarafı doğrulama mesajlarını girdilerin yanında gösteren formlar.
- Kodları yeniden adlandırmak, mesajları değiştirmek ya da bir `403`'ü kendi hata tipine çevirmek için merkezi bir yer:
  `map` seçeneği.
- Sunucun zaten `context.body`'den doğrudan işlediğin hatalar dönüyorsa gerekmez.

## Parametreler

`normalizeErrors({ map? })`:

- `map` — `(error: AppError, ctx: Ctx) => AppError | void`. Alanlar çıkarıldıktan sonra çağrılır. Değiştirmek için yeni ya da
  değiştirilmiş bir `AppError` döndür; aynısını korumak için hiçbir şey döndürme.

## Nasıl çalışır

`next()`'i sarar ve yalnız fırlatılan hata üzerinde işlem yapar:

1. Hata `AppError.from` ile normalleştirilir.
2. `error.context.body`'yi okur (`Net`'in başarısız yanıtlar için sakladığı ayrıştırılmış yanıt gövdesi). `body.fields` ya da
   `body.errors` bir nesneyse (bu sırayla bakılır) ve `context.fields` henüz yoksa onu `context.fields`'e kopyalar. Hatanın
   tipi yalın `"http"` ise `"validation"` olur. Diziler de nesne sayılır.
3. `map` çalışır ve sonuç fırlatılır.

Başarılı yanıtlara ve gövdesiz hatalara (ağ hataları, zaman aşımı) dokunmaz. 422 ve gövdesi alanları adlandıran 400 zaten
`validation` tipindedir; middleware `fields`'i ekler. Alansız düz 400 sade bir `http` hatası olarak kalır.

## Örnek

```ts
import { net, normalizeErrors, AppError } from "march/net";

net.use(normalizeErrors({
  map: (e) => {
    // Turn our backend's code into a friendlier message
    if (e.code === "EMAIL_TAKEN") return new AppError("That email is already registered", { ...e, type: "conflict", context: e.context });
  },
}));

// In a form submit handler:
export async function submit(values: SignUp) {
  try {
    await net.post("/api/users", values);
  } catch (e) {
    const err = e as AppError;
    // { email: "Invalid address" } whether the server sent `errors` or `fields`
    setFieldErrors(err.context["fields"] as Record<string, string> | undefined);
  }
}
```

## Sık yapılan hatalar

- Ağ ya da zaman aşımı hatasında `context.fields` beklemek: bunların yanıt gövdesi yoktur.
- `map`'ten `context`'i kopyalamadan yeni `AppError` döndürmek (`fields`, `body`, `url` kaybolur); `context: e.context` ver.
- Kendi hatasını yeniden fırlatan başka bir middleware'den sonra kurmak: yalnız kendisinden geçen hataları normalleştirir.
