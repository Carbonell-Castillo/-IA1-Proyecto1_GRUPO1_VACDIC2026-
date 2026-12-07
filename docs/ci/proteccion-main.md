# Protección de `main` y criterios de merge

`main` está protegida con el ruleset de repositorio **«Proteger main»**, aplicado a la rama predeterminada sin excepciones (`bypass_actors` vacío, ni siquiera para administradores).

## Reglas

| Regla | Configuración | Efecto |
|---|---|---|
| Pull request obligatorio | `pull_request` | No se puede hacer push directo a `main`. |
| Aprobaciones | `required_approving_review_count: 1` | Al menos una aprobación humana. |
| Aprobación del último push | `require_last_push_approval: true` | Quien hizo el último push no puede aprobar su propio cambio. |
| Aprobaciones vencidas | `dismiss_stale_reviews_on_push: true` | Un push nuevo descarta las aprobaciones anteriores. |
| Conversaciones | `required_review_thread_resolution: true` | Todos los comentarios de revisión deben quedar resueltos. |
| Check de CI | `required_status_checks`: `verify` (GitHub Actions) | El job `verify` del workflow CI debe estar en verde. |
| Historial | `non_fast_forward` | Sin force push. |
| Borrado | `deletion` | `main` no se puede borrar. |

## Criterios de merge

Un PR se integra solo si cumple todo lo siguiente:

1. Va de una rama `tipo/N-slug` hacia `main` y su descripción incluye `Closes #N`.
2. El check `verify` está en verde.
3. Lo aprobó el revisor de la rotación (David → Gahel, Gahel → Diego, Diego → Bruce, Bruce → David). Si ese revisor tiene commits en el PR, aprueba otro integrante ajeno a ellos.
4. No quedan conversaciones abiertas.

Al integrar, el autor registra el enlace del PR y el SHA integrado en su bitácora y verifica que la tarjeta quede en **Hecho**.

## Activación del check obligatorio

`verify` se exige después de que el workflow llegue a `main`. Si se exige antes, quedan bloqueados los PR cuyas ramas aún no tienen el workflow.

1. Integrar el PR de #7. Su propio CI muestra el primer `verify` en verde.
2. Agregar `verify` al ruleset:

   ```bash
   gh api -X PUT repos/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/rulesets/<id> --input ruleset.json
   ```

3. Las ramas abiertas actualizan desde `main` (`git merge origin/main`) para ejecutar CI.

## Verificación y evidencia

```bash
gh api repos/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/rulesets --jq '.[] | {id, name, enforcement}'
gh api repos/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/rulesets/<id>
gh pr checks <número>
```

Evidencia registrada:

- Ruleset activo (id `28899234`), con `verify` agregado el 2026-12-06 22:59: [ruleset-proteger-main.json](../evidencias/ruleset-proteger-main.json).
- Primer `verify` en verde: [ejecución 47752959396](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/47752959396) del PR [#54](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/54).
- Con `verify` en verde pero sin aprobación, GitHub marcó el PR #54 como `BLOCKED` y `REVIEW_REQUIRED`.

Comportamiento esperado:

- Un push directo a `main` se rechaza con `GH013: Repository rule violations`.
- En un PR sin aprobación o con `verify` en rojo, GitHub deshabilita el botón de merge y lista la regla pendiente.
