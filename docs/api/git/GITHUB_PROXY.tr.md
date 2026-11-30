`GITHUB_PROXY`, March'ın git için işlettiği CORS vekilinin (proxy) adresidir: `"https://git.marchjs.com"`. Bir web
sayfası github.com'un git uç noktalarıyla doğrudan konuşamaz; çünkü bu uç noktalar tarayıcıların istediği CORS
başlıklarını göndermez. Vekil, git'in kendi isteklerini iletir ve bu başlıkları ekler. Bunu `corsProxy` olarak verirsen
`clone`, `fetchRemote`, `pull`, `push` ve `listRemote` bir sayfadan GitHub'a karşı çalışır.

## Ne zaman kullanılır

- Bir tarayıcı sayfasından GitHub deposu klonlamak, çekmek ya da göndermek: `corsProxy: GITHUB_PROXY`.
- CORS başlıklarını kendisi gönderen başka bir git sunucusu (bazı kendi barındırdığın sunucular) ya da CORS olmayan bir
  Node / masaüstü ortamı: `corsProxy`'yi hiç verme.
- Kendi vekilin (örneğin bir şirket ağında): bu sabit yerine kendi URL'ni ver.
- GitHub'ın REST API'si (`githubUser`, `githubRepos`, `createPullRequest` …): gerekmez, api.github.com CORS'u kendisi
  sağlar.

## Nasıl çalışır

`corsProxy: "https://proxy.example"` ile `https://github.com/owner/repo.git/info/refs` isteği
`https://proxy.example/github.com/owner/repo.git/info/refs` adresine gider: vekil URL'si, ardından şeması atılmış özgün
URL. Vekil yalnızca git'in smart-HTTP uç noktalarını iletir, rastgele trafiği değil. Kimlik bilgilerin o isteğin
`Authorization` başlığında gider; yani vekil bunları yolda görür: güvendiğin bir vekil ve işi görecek en dar kapsamlı
belirteç (token) kullan. Sabit düz bir string'dir; kendisi hiçbir istek yapmaz.

## Örnek

```ts
import { clone, GITHUB_PROXY, vaultAuth } from "march/git";
import { createVault } from "march/vault";
import { memoryFs } from "march/fs";

const fs = memoryFs();
const vault = createVault();

// In a page, GitHub's git endpoints go through the proxy
const repo = await clone(fs, "https://github.com/owner/repo.git", {
  corsProxy: GITHUB_PROXY,
  auth: vaultAuth(vault),
  author: { name: "Ada", email: "ada@example.com" },
});
```

## Sık yapılan hatalar

- GitHub dışındaki sunucular için kullanıp isteklerin neden başarısız olduğunu merak etmek: vekil GitHub'ın git uç
  noktaları içindir.
- Sonuna yol eklemek. Yalnızca origin ver; sondaki `/` senin için kaldırılır.
- Belirteci kontrol etmediğin bir vekile göndermek.
