`denied(requirement?)`, oturum açmış kişinin bir şeyi **neden** yapamadığını söyler: başarısız olan ilk nedeni (`"auth"`,
`"method"`, `"role"` ya da `"perm"`) döndürür; her şey serbestse `null`. `can()` yalnızca evet/hayır verir; `denied()`
nedeni verir, böylece ekran "oturum aç", "bu işlem telefonla girişi ister" ya da "başka bir role ihtiyacın var" diyebilir.
`<Can>` ve `<Gate>` bunun üzerine kurulmuştur.

## Ne zaman kullanılır

- Kendini açıklaması gereken özel koruyucu: rota `guard`'ı, düğme ipucu, bir mesaj.
- İzin, rol ve oturum açma yöntemini tek denetimde birleştirmek.
- Yalnızca izin evet/hayır: `can()`; yalnızca rol: `hasRole()`.

## Nasıl çalışır

Erişim durumunu okur (reaktif) ve gereksinimi sabit bir sırayla denetler; ilk başarısızlıkta döner:

1. `"auth"` — biri oturum açmış olmalı. `auth: true` verilince ya da `method`, `role`, `perm`'den biri verilince geçerlidir;
   oturum denetimini atlamak için `auth: false` ver (herkese açık ama role duyarlı içerik).
2. `"method"` — `method` (ad ya da dizi: herhangi biri) kişinin oturum açma yöntemleri arasında olmalı (`hasMethod`).
3. `"role"` — `role` (ad ya da dizi: herhangi biri) sahip olunmalı (`hasRole`).
4. `"perm"` — `perm` (ad, dizi: herhangi biri ya da koşul fonksiyonu) `can()` denetiminden geçmeli.

Gereksinim yoksa ya da nesne boşsa sonuç `null`'dır. `Requirement` tipi: `{ perm?, role?, method?, auth? }`.

## Parametreler

- `req` — gereksinim. Varsayılan `{}`.

## Dönüş değeri

`"auth" | "method" | "role" | "perm" | null`.

## Örnek

```tsx
import { denied } from "march/data";

export function ExportButton() {
  const why = () => denied({ perm: "reports.export", method: "passkey" });
  return (
    <button disabled={!!why()} title={() => ({ auth: "Sign in first", method: "Use a passkey", perm: "Not allowed" } as Record<string, string>)[why() ?? ""] ?? ""}>
      Export
    </button>
  );
}
```

## Sık yapılan hatalar

- Sonucu boolean gibi okumak: `null` izin var, string ret demektir.
- Bir gereksinimin oturum açmayı da gerektirdiğini unutmak: oturum açmamış ziyaretçiler de denetlenecekse `auth: false` ver.
