`typeScriptPlugin(options)`, bir `AppUI`'a **gerçek TypeScript zekâsı** veren eklentidir: TypeScript dil servisi bir Web
Worker'da çalışır ve düzenleyicinin açtığı her kod dosyası için hataları, önerileri, üzerine gelme metnini, tanıma gitmeyi,
yeniden adlandırmayı, biçimlendirmeyi ve daha fazlasını yanıtlar. `codeEditorPlugin` ve `debuggerPlugin`'in kullandığı
`"typescript"` servisini sağlar.

## Ne zaman kullanılır

- `AppUI` ile yapılan bir IDE'de kırmızı ve amber alt çizgileri, tam JavaScript / TypeScript / DOM öneri listesini,
  üzerine gelince belge metnini, F12'yi, F2'yi, kaydederken biçimlendirmeyi ve import sıralamayı istiyorsan.
- `debuggerPlugin` kullanıyorsan: kodu enstrümante etmek (hata ayıklayıcının çağrılarını yazmak) için bu eklenti gerekir.
- Yalnızca renklendirme ve temel düzenleme yetiyorsa kullanma: tek başına `codeEditorPlugin` daha hafiftir (TypeScript
  derleyicisi birkaç megabayttır).

## Nasıl çalışır

Eklentinin kimliği `march.typescript`'tir. `activate`'te `worker` adresinden bir `Worker` başlatır; o da `typescript.js`'i
ve `lib` içindeki `lib*.d.ts` dosyalarını yükler, sonra istekleri yanıtlar. Bu adreslerin hepsi **senin** dosyalarındır:
uygulama onları sunmalıdır (March'a gömülü değildir). Trusted Types'lı bir CSP altında worker adresi, yalnızca aynı kökenli
`.js` adreslerini kabul eden `march-worker` ilkesiyle üretilir; bu yüzden CSP'de `trusted-types march-worker` yazmalıdır.

- Düzenleyicinin açtığı her dosya **izlenir**: yazma `delay` ms durulunca metni worker'a gider ve worker sorunlarını
  (`CodeProblem`: aralık, ileti, TypeScript kodu, hata ya da uyarı) döndürür.
- İstekler promise'tir: `complete`, `hover`, `definition`, `rename`, `format`, `details`, `signature`, `fixes`,
  `organize`, `references`, `symbols`, `outline`, `inlay` ve `instrument`. `version()` çalışmaya başlayınca TypeScript
  sürümüdür. Bunlar, başka bir eklentiden `ctx.service("typescript")` ile alabileceğin `TypeScriptService`'tir.
- `env`, ilk yanıttan önce bildirim (declaration) dosyaları yüklemeni sağlar. Onlar olmadan her `march` import'u `any`
  olur; gerçek `.d.ts` metniyle (`declare module "march/icons" { ... }`) gerçek türler ve hatalar alırsın.
- `view`, ana uygulamanın servise dosyanınkinden farklı bir metin vermesine izin verir (örneğin çalışmadan önce
  sarılan kod). Metni ve metnin eklendiği yerleri döndürür; konumlar dosyaya geri eşlenir.
- TypeScript'in kendi iletileri sayfa dilini izler (`locale`); dil değişince sorunlar yeniden istenir.
- Worker başlamazsa hata konsola yazılır ve servis sessiz kalır: diğer özellikler çalışmaya devam eder.

## Seçenekler

- `worker` (zorunlu): `ts-worker.js` adresi (March'ın `src/components/composite/app-ui/` içindeki dosyası).
- `typescript` (zorunlu): `typescript.js` adresi (`typescript` paketinin `lib/` klasöründen).
- `lib` (zorunlu): lib `.d.ts` dosyalarının klasörünün adresi, `/` ile biter.
- `delay` (varsayılan `300`): yazdıktan sonra sorun istemeden önce beklenecek milisaniye.
- `view`: yukarıda anlatıldığı gibi `(path, text) => ({ text, inserts })`.
- `env`: `() => Record<string, string>` (ya da bir promise): yola göre bildirim dosyaları.

## Örnek

```tsx
import { AppUI, codeEditorPlugin, typeScriptPlugin, definePlugin } from "march/ui";

// The TypeScript plugin first, the editor second: the editor looks up the "typescript" service when a file opens.
const ts = typeScriptPlugin({
  worker: "/assets/ts-worker.js",
  typescript: "/assets/typescript.js",
  lib: "/assets/ts-lib/",
  delay: 400,
  env: () => fetch("/assets/march.d.ts").then((r) => r.text()).then((text) => ({ "march.d.ts": text })),
});

// Another plugin that uses the service.
const stats = definePlugin({
  id: "my.stats", requires: ["march.typescript"],
  activate(ctx) {
    ctx.on("typescript:ready", (version) => console.log("TypeScript", version));
  },
});

<AppUI panels={panels} plugins={[ts, codeEditorPlugin(), stats]} />
```

## Sık yapılan hatalar

- Yanlış adresler: `typescript.js` ya da lib klasörü için 404, servisi sessiz bırakır. Konsolda
  "TypeScript did not start" iletisine bak.
- `trusted-types march-worker` olmayan bir CSP: worker engellenir.
- Worker'ı ya da `typescript.js`'i başka bir kökene koymak: ilke yalnızca aynı kökenli `.js` kabul eder.
- `lib` sonundaki `/`'ı unutmak.
- İki kez eklemek: eklenti kimliği sabittir, ikinci örnek yok sayılır.
