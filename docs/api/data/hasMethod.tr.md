`hasMethod(method)`, oturum açmış kişinin **belirli bir yöntemle oturum açıp açmadığını** söyler: `"password"`, `"otp"`,
`"passkey"`, `"phone"` ya da `setAccess({ methods })` içinde seçtiğin herhangi bir ad. Reaktiftir. Hassas bir işlemden
önce daha güçlü bir girişi istemeni sağlar ("ödeme hesabını değiştirmek için passkey ile yeniden gir").

## Ne zaman kullanılır

- Kişinin nasıl oturum açtığına göre farklı bir uyarı göstermek ya da riskli bir ekrandan önce kimliği güçlendirmesini istemek.
- Bir yöntemi ekranın erişim kuralının parçası yapmak: `<Gate method="passkey">` ya da `denied({ method })`; bunlar
  "oturum açılmamış" durumunu da ele alır.
- İzinler ya da roller: `can()`, `hasRole()`.

## Nasıl çalışır

Erişim durumunun (reaktif sinyal) `methods` listesini okur ve ad varsa `true` döndürür. **Dizi** verirsen adlardan
**herhangi biri** istenir (`hasMethod(["passkey", "otp"])`). `setAccess()` öncesinde ya da `setAccess(null)` sonrasında liste
boştur, yanıt `false` olur. Adlar senindir: March onlara anlam yüklemez; bu yüzden `setAccess` çağıran kodla soran kodda
tutarlı kullan. Tip güvenliği için `AccessRegister` ile daraltılabilirler.

## Parametreler

- `m` — bir yöntem adı ya da adlar dizisi (herhangi biri).

## Dönüş değeri

`boolean`.

## Örnek

```tsx
import { setAccess, hasMethod } from "march/data";

setAccess({ user: { id: 1 }, methods: ["password"] });

export function PayoutSettings() {
  return (
    <section>
      <h2>Payout account</h2>
      {() => hasMethod("passkey")
        ? <button>Change account</button>
        : <p>Sign in again with a passkey to change this.</p>}
    </section>
  );
}
```

## Sık yapılan hatalar

- "Hepsi" beklemek: dizi adlardan **herhangi biri** demektir.
- Oturum açmamış kişi için kullanmak: orada `false` döner; nedeni için `signedIn()` ya da `denied()` kullan.
- Sunucuya bir şey kanıtladığını sanmak: istemci durumudur.
