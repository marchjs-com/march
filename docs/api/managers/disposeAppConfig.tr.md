`disposeAppConfig()` yapılandırma yöneticisini kapatır. Yapılandırma yöneticisi uygulamanın ayarlarını katmanlar hâlinde
(varsayılanlar, ortam, uzak, çalışma anı geçersiz kılmaları) tutar ve `appConfig().get("api.baseUrl")` sorusuna cevap
verir. `disposeAppConfig()` örneği atar ve bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: her test taze bir yapılandırmayla başlar.
- Sayfayı yenilemeden, kötü bir uzak yüklemeden sonra baştan başlamak.
- `defaults`, `env` ya da `validate` değerlerini değiştirmek: **configureAppConfig** senin yerine dispose eder.

## Nasıl çalışır

Yapılandırma örneğinin dinleyicisi ya da zamanlayıcısı yoktur; sökülecek bir şey yok, asıl önemli olan **unutulanlardır**.
Uzak katman (`load()`'un getirdiği) ve her çalışma anı geçersiz kılması (`set()`) yalnızca örneğin içinde yaşar, bu yüzden
kaybolur. `configureAppConfig`'e verdiğin `defaults`, `env` ve `validate` yöneticinin yapılandırmasında kalır; sonraki
`appConfig()` varsayılan katmanı yeniden kurar ve `<meta name="m-config">` ortam katmanını yeniden okur. Eski `AppConfig`
nesnesini tutan kod son değerlerini görmeye devam eder ve değişiklikleri artık izlemez: onu saklamak yerine yeniden
`appConfig()` iste.

## Örnek

```ts
import { appConfig, configureAppConfig, disposeAppConfig } from "march/managers";

configureAppConfig({ defaults: { ui: { density: "comfortable" } } });
appConfig().set("ui.density", "compact");
console.log(appConfig().source("ui.density")); // "override"

disposeAppConfig();

console.log(appConfig().get("ui.density"));    // "comfortable": the override is gone, defaults stay
```

## Sık yapılan hatalar

- Geçersiz kılmaların kalıcı olmasını beklemek: yalnızca bellekte tutulurlar.
- Uzak yapılandırma gelmeden dispose edip katmanın neden boş olduğunu şaşırmak: `load()`'u yeniden çağır.
