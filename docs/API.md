# واجهة خادم اللعب (WebSocket على `/ws`)

كل رسالة JSON: `{ "t": النوع, "rid": رقم الطلب, ...الحقول }`. الرد: `{ "t":"res", "rid", ... }` أو `{ "t":"res", "rid", "error": رمز }`.
`GET /health` يعيد `{ok, online, matches, queue, uptime}`.

الحدود: ٢٠ رسالة/ثانية للاتصال، ٤ ك.ب للرسالة، ٢٠ حساباً/ساعة لكل عنوان.

## الحساب
| t | الحقول | الرد |
|---|---|---|
| register | name (٣–١٦ حرفاً/رقماً، فريد), avatar 0–3 | token, me |
| login | token | me (وإن وُجدت مباراة جارية يصل `match`) |
| me | | me = {id,name,avatar,carrom:{rating,games,wins},billiards:{…}} |
| delete | | يحذف الحساب وبياناته |

## اللعب
| t | الحقول | ملاحظات |
|---|---|---|
| queue / leave | game: carrom, 8ball, 9ball | مباراة مصنفة |
| room.create | game | code من ٦ أرقام، مباراة ودية |
| room.join | code | |
| shot | match, n, shot:{angle, power 0.04–1, spinX, spinY, t, cue?} | n = رقم الضربة المتوقع. `cue` فقط عند «الكرة في اليد» |
| resign | | |
| chat | msg 0–5 | رسائل جاهزة فقط |
| rematch | match | يلزم موافقة الطرفين، ودية |

العميل لا يرسل نتيجة أو مواضع أبداً.

## الأصدقاء والمجتمع
friends · friend.add{name} · friend.accept{id} · friend.remove{id} · invite{id,game} · block{id} · report{id, reason: cheating|abuse|name|stalling, match} · leaderboard{game: carrom|billiards}

## أحداث من الخادم
- `match` {id, game, rated, n, seat, state, players[], left, turnMs, away[]}
- `shot` {id, n, by, shot, state, msg, foul, left}
- `turn` {id, n, state, left, skipped} عند انتهاء وقت الدور
- `end` {id, winner (أو null = ملغاة), reason: played|resign|disconnect|timeout|server_restart, rated, delta, rating, n}
- `peer` {away} · `chat` {msg} · `invite` {code, game, from} · `friends` {list} · `rematch` {id}

## أخطاء شائعة
name_taken, bad_name, bad_token, login_first, not_your_turn, stale, bad_shot, striker_blocked, bad_cue_spot, no_ball_in_hand, no_room, own_room, peer_gone, already_playing, too_many_accounts.
