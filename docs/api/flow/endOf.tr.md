`endOf(ref)`, `"check.in"` gibi bir kenar ucunu düğüm kimliği ve port kimliğine ayırır: `["check", "in"]`. Akış
belgesindeki kenarlar uçlarını `"düğüm.port"` metniyle adlandırır; bunları ayırmayı bilen tek yer burasıdır.

## Ne zaman kullanılır

`flow.edges()` ya da kayıtlı bir belgeyi okurken bir kenarın hangi düğüme dokunduğunu bilmeniz gerektiğinde: bir
düğümün komşularını bulmak, kendi kenar listenizi çizmek, testte bir bağlantıyı denetlemek ya da düğüm çalıştırıcısı
yazmak. Tuval, çalıştırıcı, `validateFlow` ve `portPoint` hepsi bunu kullanır.

## Parametreler ve dönüş değeri

- `ref`: `"düğümKimliği.portKimliği"` biçiminde metin.
- `[düğümKimliği, portKimliği]` çifti döndürür. Port, **son** noktadan sonraki her şeydir; bu yüzden düğüm kimliğinde
  nokta olamaz (`validateFlow` reddeder). Noktasız bir metin `[ref, ""]` döndürür: metnin tamamı düğüm, port boştur.

Düğümün ya da portun var olup olmadığına bakmaz.

## Örnek

```ts
import { endOf, createFlow } from "march/flow";

const flow = createFlow({ types, doc });

// Ids of the nodes that feed "check".
const feeders = flow.edges()
  .filter((e) => endOf(e.to)[0] === "check")
  .map((e) => endOf(e.from)[0]);

const [node, port] = endOf("hook.out"); // "hook", "out"
```

## Sık yapılan hatalar

- `ref.split(".")` ile ayırmak: port kimliğinde nokta olduğu anda bozulur. `endOf` son noktadan böler.
- Noktalı bir düğüm kimliğiyle ref üretmek; belge doğrulamadan geçemez.
