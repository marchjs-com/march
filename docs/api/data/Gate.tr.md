`Gate`, **tüm bir ekranı ya da bölümü** korur: gereksinim karşılanıyorsa children'ını gösterir, karşılanmıyorsa `fallback`'ini
**neden** ve gereksinimle çağırır; böylece kişiye neyin eksik olduğunu söyleyebilirsin ("oturum aç", "bu ekran telefonla
girişi ister", "yönetici rolü gerekir"). Açıklama yapan `Can`'dir.

## Ne zaman kullanılır

- Bir koşul olmadan tamamen erişilemeyen sayfa ya da panel: faturalama, yönetim, daha güçlü bir oturum açma yöntemi isteyen bölüm.
- Basitçe kaybolan küçük parçalar (düğme, menü öğesi): `Can` (ya da `can()`).
- Sayfa yüklenmeden gezinmeyi engellemek: rota `guard`'ı (içinde `denied()` kullan).
- Yalnızca arayüzü gizler; aynı kuralı sunucuda da uygula.

## Nasıl çalışır

`Gate`, March'ın canlı bölgede çalıştırdığı bir fonksiyon döndürür. Prop'lardan bir gereksinim kurar, `denied(requirement)`
sorar ve erişim durumu değişince yeniden çizer.

- Reddedilmediyse `children` gösterilir.
- Reddedildiyse `fallback` bir fonksiyonsa `fallback(why, requirement)` olarak çağrılır (parametresi ne olursa olsun
  her fonksiyon); değilse değerin kendisi gösterilir; fallback yoksa hiçbir şey.
- `why` sırayla denetlenen `"auth"` (kimse oturum açmamış), `"method"`, `"role"` ya da `"perm"` olur; böylece doğru bir
  sonraki adımı sunabilirsin (oturum aç düğmesi, "parola yerine passkey kullan" uyarısı, "erişim iste" bağlantısı).
- Herhangi bir gereksinim verilince oturum açmamış ziyaretçiler reddedilir. `auth` ile yalnızca oturum açmayı isteyebilir
  (`auth`) ya da oturum denetimini atlayabilirsin (`auth={false}`).

## Prop'lar

- `perm` — izin adı, dizi (herhangi biri) ya da `(access) => unknown` koşulu.
- `role` — rol adı ya da dizi (herhangi biri).
- `method` — oturum açma yöntemi adı ya da dizi (herhangi biri).
- `auth` — `true`, başka gereksinim olmasa bile oturum açmış kullanıcı ister; `false` oturum denetimini atlar.
- `fallback` — içerik ya da `(reason, requirement) => content`.
- `children` — korunan içerik.

## Örnek

```tsx
import { Gate } from "march/data";
import { Link } from "march/router";

export function BillingPage() {
  return (
    <Gate
      perm="billing.view"
      method="passkey"
      fallback={(why) => (
        why === "auth" ? <p>Please <Link href="/login">sign in</Link>.</p>
        : why === "method" ? <p>Billing needs passkey sign-in.</p>
        : <p>You do not have access to billing.</p>
      )}
    >
      <h1>Billing</h1>
    </Gate>
  );
}
```

## Sık yapılan hatalar

- Fallback'i yönlendirme yeri sanmak: yönlendirmeyi rota `guard`'ından yap.
- Küçük öğeler için kullanmak: `Can` daha hafiftir ve neden parametresi yoktur.
- Sunucunun da korunduğunu varsaymak.
