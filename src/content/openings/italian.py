OPENING = {
    "id": "italian",
    "name": "Italian Game",
    "eco": "C50–C55",
    "section": "open",
    "orientation": "white",
    "tagline": "1.e4 e5 2.Nf3 Nc6 3.Bc4 and one quiet plan: c3, d3, castle, Re1, the knight to g3, and d4 when every piece is ready. Plus the punishments for the club's favourite slips.",
    "level": "Beginner → Club",
    "theory": {
        "big_idea": "3.Bc4 puts your bishop on the a2–g8 diagonal, aimed at f7, the one square next to Black's king that only the king defends. This course does not rush at it. You build: c3 and d3 hold the centre, you castle, the rook goes to e1, and the queen's knight takes the long road from b1 to d2, f1 and g3, where it eyes f5 and h5. Only then, with every piece behind it, the d-pawn goes to d4. The masters call it the Giuoco Pianissimo, the very quiet game, and it is how the world's best play the Italian today. It suits a club player because the same setup works against almost everything Black does: 3...Bc5, 3...Nf6 with 4.d3, and 3...h6 all lead to the same kind of position, often the very same one. The other half of the course is about timing. When Black wastes a move (4...d6 against 4.c3, or 3...f5), d4 comes at once and the game opens before Black is ready.",
        "structure": "Most chapters reach the small centre: your pawns on d3 and e4 against Black's on d6 and e5. Nothing is exchanged, so the game is about piece placement: whose knight reaches its best square first, and who gets their pawn break in on good terms. Yours is d3–d4, played when the rook on e1, the knight on g3 and the pawn on c3 all support it. Then you have c3, d4 and e4 against d6 and e5, the big centre, and if Black takes on d4 you take back with the c-pawn and keep two pawns side by side. Black's breaks are ...d5 and, once a knight reaches g6, ...f5. In the Two Knights with 4...d5 the centre opens at once: your pawn on e4 is traded for Black's d-pawn, and the e-file belongs to your rook.",
        "white_plans": [
            "The setup, in this order: c3, d3, O-O, Re1, Nbd2, Nf1, Ng3, h3 when a bishop or knight wants g4. Then d4.",
            "Against ...Bg4, ask the bishop with h3. If it stays on h5, the knight tour ends on g3 with the bishop under attack.",
            "When Black's knight is not on f6 to hit e4 (4...d6 against 4.c3, 3...h6 and ...Bc5 first), play c3 and d4 at once: the centre comes with gain of time.",
            "On the queenside, a4 and b4 gain space and push Black's bishop off c5 and b6. It is the plan the masters use while the knight goes round.",
        ],
        "black_plans": [
            "Mirror your setup: ...d6, ...O-O, ...a6 and ...Ba7, so the bishop is safe from d4 and b4.",
            "Pin the knight on f3 with ...Bg4. Club players do it more than anything else; h3 and the knight tour answer it.",
            "Offer a trade of bishops with ...Be6. Taking on e6 leaves Black with doubled e-pawns and the half-open f-file.",
            "Break with ...d5. In the Two Knights it comes on move four; in the Pianissimo it waits until Black's pieces are ready.",
        ],
        "traps": [
            "The Two Knights, 4.d3 d5 5.exd5 Nxd5 6.O-O Bg4 7.Re1 f6? 8.Nxe5! The knight is pinned only to your queen. 8...fxe5 or 8...Nxe5 9.Qxg4, and 8...Bxd1 9.Nxc6+ is a discovered check that wins the queen back with interest.",
            "4.c3 d6 5.d4 exd4 6.cxd4 Bb4+ 7.Nc3 Bg4 8.O-O Nf6 9.Nd5! The knight hits b4 and f6, and after 9...Nxd5 10.exd5 Bxf3 11.gxf3 Ne7 12.Qa4+ the bishop on b4 falls.",
            "3...d6 4.c3 Bg4 5.Qb3. The queen hits b7 and f7 at once. 5...Bxf3? walks into 6.Bxf7+ Ke7 7.Qe6#.",
            "3...f5 4.d3 Nf6 5.O-O Bc5 6.Nc3 d6 7.Bg5 h6 8.Bxf6 Qxf6 9.Nd5 Qd8 10.d4! Black's king is still on e8 when the centre opens.",
            "The trap set for you: 3...Nd4, the Blackburne Shilling Gambit. 4.Nxe5? Qg5 and the queen hits your knight and g2. Take the other knight instead, 4.Nxd4 exd4 5.O-O, and you are better. The trap course plays it from both chairs.",
            "Another one set for you, in the first chapter: after 10...b5, retreat the bishop first. 11.Ng3?? Bxf3 12.Qxf3 bxc4 and the bishop is gone.",
        ],
        "who": "Play it if you want 1.e4 e5 positions you can understand without memorising theory, with one plan that carries you through most games. Carlsen, Caruana and So play this quiet Italian against the best in the world, and it works at every level for the same reason: White keeps a small edge, the position stays healthy, and the player who knows where the pieces go outplays the one who does not. If you want sharper play, the Fried Liver trap course covers 4.Ng5 against the Two Knights.",
    },
    "lines": [
        {
            "name": "Giuoco Pianissimo: the pin on g4 and the knight tour",
            "slug": "pianissimo",
            "note": "The course's main road. Against 3...Bc5 you play c3, d3 and castle. More than a third of club players then pin your knight with ...Bg4. h3 asks the bishop, it stays on h5, and the knight goes round from d2 to f1 and g3, where it hits the bishop. Then, with every piece behind it, d4.",
            "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5 Nbd2 O-O Re1 a6 Nf1 b5 Bb3 h6 Ng3 Bg6 d4",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 9, "games": 16003, "white": 26, "draw": 54, "black": 20},
            "plan": {
                "tier": "Plans",
                "structure": "italian-big-centre",
                "point": "The centre is about to open on your terms. You have pawns on c3, d4 and e4 against d6 and e5. The rook on e1 and the knight on g3 both guard e4, the knight eyes f5 and h5, and the bishop on b3 still aims at f7.",
                "next": [
                    "If Black takes on d4, take back with the c-pawn: cxd4 keeps two pawns side by side in the centre.",
                    "Nh4 hits the bishop on g6, and the other knight heads for f5.",
                    "Be3 and Qd2 or Qe2 finish your development; then a rook comes to c1 or d1.",
                    "If Black plays ...Bb6 and ...Na5 to hit your bishop, retreat it to c2. From there it still looks at the kingside.",
                ],
                "endgame": "Keep your light-squared bishop. It still aims at f7 from b3 or at the kingside from c2, while Black's bishop on g6 bites on your pawn on e4.",
            },
            "notes": {
                1: "The king's pawn.",
                2: "Black answers in kind.",
                3: "Develop, and attack the pawn on e5.",
                4: "Black defends it.",
                5: "The Italian bishop, aimed at f7, which only Black's king defends. Four club players in ten choose 3.Bc4 here, more than any other move.",
                6: "The Giuoco Piano. Black's bishop mirrors yours and aims at f2.",
                7: "The course's move. The pawn takes d4 away from Black's knight and prepares d3–d4 for later. It also gives your bishop a way home, to b3 and then c2.",
                8: "Black hits e4. Half of club players play it here.",
                9: "Defend e4 with a pawn and keep the centre closed. This is the Giuoco Pianissimo, the very quiet game. A little over half of club players push 5.d4 instead, which opens the game at once and leads to sharp theory; 5.d3 keeps the same plan against every Black setup.",
                10: "The most common reply. Black supports e5 and opens the bishop on c8.",
                11: "Castle. Your king is safe, and the rook on f1 is ready to go to e1.",
                12: "The pin. More than a third of club players choose it here: your knight on f3 is pinned to the queen.",
                13: "Ask the bishop at once. The masters play 7.Nbd2 more often, and the engine rates both moves the same; h3 first makes Black decide now whether to keep the pin or give up the bishop.",
                14: "Three club players in four keep the pin.",
                15: "The knight starts its tour: d2, then f1, then g3, where it will hit the bishop on h5. Not 8.Bg5, the club's second choice, and not 8.g4: each costs a third of a pawn or more, and 8.g4 loosens the squares around your own king for good.",
                16: "Black castles.",
                17: "The rook guards e4 and clears f1 for the knight.",
                18: "Black makes room for ...Ba7 and gets ready to push ...b5.",
                19: "Step two of the tour. The knight goes back to f1, and g3 is next.",
                20: "Black hits your bishop.",
                21: "Retreat to b3, still on the a2–g8 diagonal and still aimed at f7. Not 11.Ng3?? first: 11...Bxf3 12.Qxf3 bxc4 and Black wins your bishop.",
                22: "Black takes g5 away from your bishop and knight.",
                23: "The knight arrives on g3 and hits the bishop on h5.",
                24: "The bishop steps back to g6.",
                25: "Now d4. Every piece is behind it: the rook on e1 and the knight on g3 hold e4, and the pawn on c3 is ready to take back on d4. This is the timely d4 the whole course builds toward. The plan card says what comes next.",
            },
        },
        {
            "name": "Giuoco Pianissimo: both sides castle, and ...Be6",
            "slug": "pianissimo-castles",
            "note": "Three club players in ten castle on move five instead of playing ...d6. You castle too, and h3 keeps Black's bishop off g4. The club's favourite answer is to offer a trade on e6: take it, and Black's e-pawns are doubled. Then the queenside pawns go forward.",
            "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 O-O O-O d6 h3 Be6 Bxe6 fxe6 b4 Bb6 Nbd2 a6 a4",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 13, "games": 1374, "white": 20, "draw": 67, "black": 13},
            "plan": {
                "tier": "Structure",
                "point": "Black has two pawns on the e-file, and the one on e6 has no pawn left that can defend it. In return Black's rook looks down the half-open f-file at your knight on f3. You have more space on the queenside, where your pawns on a4 and b4 point at the bishop on b6.",
                "next": [
                    "a5 drives the bishop to a7, and then b5 hits the knight on c6.",
                    "Re1, then Nf1 and Ng3 as in the first chapter, so the knight covers your kingside.",
                    "Qb3 hits e6, the pawn no other pawn can defend.",
                    "If Black plays ...d5, keep the tension: the pawn on e4 is guarded by the rook and by d3.",
                ],
                "endgame": "The doubled e-pawns are Black's long-term problem. In an endgame the pawn on e6 is a target for your rook and king, and Black's extra central pawn cannot move without leaving a hole.",
            },
            "notes": {
                1: "The king's pawn.",
                2: "Black answers in kind.",
                3: "Develop, and attack e5.",
                4: "Black defends it.",
                5: "The Italian bishop, aimed at f7.",
                6: "The Giuoco Piano.",
                7: "The course's move: c3 takes d4 from Black's knight and prepares d4 for later.",
                8: "Black hits e4.",
                9: "Defend e4 and keep the centre closed: the Pianissimo.",
                10: "Black castles first. Three club players in ten do it here.",
                11: "Castle too.",
                12: "The most common move. Black supports e5.",
                13: "Take g4 away from Black's bishop and knight before anything else. Club players with White choose it most here. Not 7.Bg5: 7...h6 asks the bishop at once, and the engine rates it a third of a pawn worse than h3.",
                14: "Three club players in ten offer the trade of the light-squared bishops.",
                15: "Take. After ...fxe6 Black has doubled e-pawns. Not 8.Re1?, the natural move: 8...Nxe4! and the pawn on d3 cannot guard both e4 and your bishop. 9.dxe4 Bxc4 leaves Black a pawn up, and 9.Rxe4 d5 forks your rook and bishop.",
                16: "Black recaptures toward the centre, and the f-file opens for Black's rook.",
                17: "The b-pawn hits the bishop and takes space on the queenside.",
                18: "The bishop retreats.",
                19: "Develop. The knight can go to c4 to hit the bishop on b6, or round to g3 as in the first chapter.",
                20: "Black keeps your pawn off b5.",
                21: "Push on. a4–a5 next leaves the bishop on b6 short of squares. The plan card says what comes next.",
            },
        },
        {
            "name": "...h6: the Pianissimo with b4",
            "slug": "h6",
            "note": "One club player in seven plays 3...h6, and you castle. Black brings out the knight and the bishop, and the position is the Pianissimo with ...h6 thrown in. The same position comes from the Two Knights when Black meets d3 with ...h6, and from the Pianissimo when Black plays ...h6 instead of ...d6. When ...Bg4 comes, h3 asks the bishop, b4 takes space and the knight goes round.",
            "moves": "e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3 Bc5 c3 d6 Nbd2 O-O Re1 Bg4 h3 Bh5 b4 Bb6 Nf1 Bg6 a4",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 12, "games": 1231, "white": 27, "draw": 51, "black": 22},
            "plan": {
                "tier": "Plans",
                "structure": "open-game-small-centre",
                "point": "Both sides have castled behind a closed centre: d3 and e4 against d6 and e5. Your pawns on a4 and b4 point at the bishop on b6, and the knight is one move from g3.",
                "next": [
                    "a5 drives the bishop to a7. If Black stops it with ...a5, b5 hits the knight on c6.",
                    "Ng3 and then Nh4, to trade the knight for the bishop on g6.",
                    "d4 once the knight is on g3 and the rook on e1 holds e4.",
                    "If Black plays ...Nh5 to jump to f4, the knight on g3 is the piece that stops it: trade on h5.",
                ],
                "endgame": "With the queenside pawns advanced, an endgame suits you: a4, b4 and c3 against a7, b7 and c7, and your pawns are further up the board.",
            },
            "notes": {
                1: "The king's pawn.",
                2: "Black answers in kind.",
                3: "Develop, and attack e5.",
                4: "Black defends it.",
                5: "The Italian bishop.",
                6: "One club player in seven plays this. It keeps your knight and bishop off g5, and it costs Black a move.",
                7: "Castle. The engine rates castling and 4.d4 best here; castling keeps the course's setup. A quarter of club players play 4.d4, and it is good too.",
                8: "Six club players in ten bring the knight out and hit e4.",
                9: "Defend e4. The engine prefers 5.d4 by a fifth of a pawn; d3 keeps your setup, and it is the same position the Two Knights reaches when Black meets d3 with ...h6 and you castle.",
                10: "Six club players in ten put the bishop on c5.",
                11: "As in the Pianissimo: c3 takes d4 from Black's knight and prepares d4.",
                12: "Black supports e5. Four club players in ten choose it.",
                13: "The knight starts its tour. The masters play 7.Re1 more often; after 7.Re1 O-O 8.Nbd2 it is the same position.",
                14: "Black castles.",
                15: "The rook guards e4 and clears f1 for the knight.",
                16: "The pin, the club's most common move here.",
                17: "Ask the bishop.",
                18: "Most club players keep the pin.",
                19: "Gain space on the queenside and hit the bishop on c5. With the bishop on h5 the engine likes b4 here better than going straight round with the knight.",
                20: "The bishop retreats to b6.",
                21: "Now the knight tour: f1, then g3, where it hits the bishop.",
                22: "Black steps the bishop back to g6 before the knight arrives.",
                23: "Keep pushing on the queenside: a4–a5 will chase the bishop off b6. The plan card says what comes next.",
            },
        },
        {
            "name": "4...d6: d4 at once",
            "slug": "bc5-d6",
            "note": "Three club players in ten answer 4.c3 with ...d6 instead of bringing out the knight. With no knight on f6 to hit e4, d4 comes at once and takes the centre. The club's favourite replies lose more: a check on b4, a pin on g4, and the knight jump to d5 wins a piece.",
            "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb4+ Nc3 Bg4 O-O Nf6 Nd5 Nxd5 exd5 Bxf3 gxf3 Ne7 Qa4+ Qd7 Qxb4",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 9, "games": 101, "white": 44, "draw": 33, "black": 23},
            "plan": {
                "tier": "Foundation",
                "point": "You are a piece up. The price is your kingside pawns: the g-pawn is gone and the f-pawns are doubled, so Black's queen will look for a way to h3 and your king.",
                "next": [
                    "Kh1, then bring the queen back toward the kingside: on b3 or c3 it guards f3 along the third rank.",
                    "Rg1 once the king is on h1. The open g-file points at Black's king.",
                    "Trade pieces. Every trade brings the extra piece closer to a won endgame.",
                ],
                "endgame": "A piece up, trade down. Your broken kingside pawns matter far less once the queens are off.",
            },
            "notes": {
                1: "The king's pawn.",
                2: "Black answers in kind.",
                3: "Develop, and attack e5.",
                4: "Black defends it.",
                5: "The Italian bishop.",
                6: "The Giuoco Piano.",
                7: "c3, preparing d4.",
                8: "Three club players in ten defend e5 with the pawn instead of developing the knight.",
                9: "With no knight on f6 to hit e4, d4 comes at once and takes the centre while Black's pieces are not ready. The engine rates it a third of a pawn better than 5.d3.",
                10: "Nine club players in ten take.",
                11: "Recapture with the pawn. Now you have two pawns side by side on d4 and e4, and the bishop on c5 is attacked.",
                12: "Half of club players give check.",
                13: "Block with the knight; two club players in three do. Not 7.Bd2, the other common block: after 7...Bxd2+ the dark-squared bishops come off and Black is comfortable. The engine rates 7.Bd2 more than half a pawn worse than 7.Nc3.",
                14: "Four club players in ten pin the other knight.",
                15: "Castle. If Black takes on c3, bxc3 gives you three pawns in the centre.",
                16: "Three club players in ten develop the knight and hit e4.",
                17: "The knight jumps to d5 and attacks both of Black's minor pieces in front of it: the bishop on b4 and the knight on f6.",
                18: "Black trades off the attacker.",
                19: "Take back with the pawn. Now it attacks the knight on c6, and the bishop on b4 has nothing to protect it.",
                20: "Black gives up the bishop to break your king's pawns before it saves the knight.",
                21: "Take with the pawn, not the queen. The queen stays on d1, one move from a4.",
                22: "The knight runs from the pawn on d5.",
                23: "Check, and the queen attacks the bishop on b4 at the same time.",
                24: "Black blocks the check with the queen.",
                25: "Take the bishop. You are a piece up. The plan card says what comes next.",
            },
        },
        {
            "name": "3...d6: the queen to b3",
            "slug": "d6",
            "note": "One club player in fifteen defends e5 with 3...d6 and shuts in the bishop on f8. You play c3, and when a third of club players pin your knight with ...Bg4, the queen jumps to b3 and hits b7 and f7 at once. Take the b-pawn, and bring the queen home.",
            "moves": "e4 e5 Nf3 Nc6 Bc4 d6 c3 Bg4 Qb3 Qd7 Qxb7 Rb8 Qa6 Rb6 Qa4 Nf6 d3",
            "tier": "Plans",
            "drill": True,
            "record": {"at": 7, "games": 205, "white": 44, "draw": 30, "black": 26},
            "plan": {
                "tier": "Plans",
                "point": "You are a pawn up: Black's b-pawn. Black has the half-open b-file and quicker development, so your job now is to finish developing and keep the queen out of trouble.",
                "next": [
                    "If Black takes on f3, recapture with the g-pawn: 9...Bxf3 10.gxf3. Then Bb3, Be3 and Nd2, and castle long, where your king has the pawns on a2, b2 and c3 in front of it.",
                    "Nbd2 and castle short if Black leaves the bishop on g4.",
                    "Keep the bishop on c4 or b3. It still aims at f7, and Black's king has not castled.",
                    "Watch b2. The rook on b6 is aimed at it, and only the bishop on c1 guards it.",
                ],
                "endgame": "An extra pawn on the queenside is a passed pawn waiting to happen. Trade pieces, not pawns.",
            },
            "notes": {
                1: "The king's pawn.",
                2: "Black answers in kind.",
                3: "Develop, and attack e5.",
                4: "Black defends it.",
                5: "The Italian bishop.",
                6: "One club player in fifteen defends e5 with the pawn. The bishop on f8 is shut in behind it.",
                7: "The engine's choice, and the course's setup: c3 prepares d4, and the queen can go to b3.",
                8: "A third of club players pin your knight.",
                9: "The queen hits b7 and f7 at once. With the bishop gone from c8, nothing guards b7. This is the engine's first choice.",
                10: "One club player in five defends f7 with the queen and gives up the b-pawn.",
                11: "Take it. The pawn is free, and the queen attacks the rook on a8.",
                12: "The rook steps to b8 and attacks your queen.",
                13: "The queen steps off the b-file to a6, where it attacks the knight on c6.",
                14: "Four club players in ten chase the queen again.",
                15: "Back to a4. The queen still attacks the knight on c6, which is pinned to Black's king. Not 8.Qa3?, which lets 8...d5 hit your bishop.",
                16: "Black develops and gets ready to castle.",
                17: "Guard e4 and open the way for the bishop on c1. The plan card says what comes next.",
            },
        },
        {
            "name": "Two Knights, 4.d3 d5: Nxe5 against the pin",
            "slug": "two-knights-d5",
            "note": "One club player in nine answers 4.d3 with ...d5 at once. You take, castle and put the rook on e1, against the pawn on e5. A quarter of club players pin your knight with ...Bg4, and when they guard e5 with ...f6, the pinned knight takes on e5 anyway.",
            "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 d5 exd5 Nxd5 O-O Bg4 Re1 f6 Nxe5 Nxe5 Qxg4 Ne7 Qe4 Nxc4 dxc4 c6 Nc3",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 11, "games": 384, "white": 42, "draw": 36, "black": 22},
            "plan": {
                "tier": "Structure",
                "point": "You are a pawn up, with your queen and rook on the open e-file and Black's king still on e8. Your queenside pawns, a2, b2, c2 and c4, are four against Black's three.",
                "next": [
                    "Bf4 and Rad1: every piece comes to the centre files.",
                    "If Black's king runs to f7, keep the pieces aimed at it: the bishop on f4 hits d6 and c7.",
                    "If the queens come off, the extra queenside pawn decides: push it forward with your king behind it.",
                ],
                "endgame": "Four pawns against three on the queenside is a passed pawn in the making. Trade the queens and walk your king to the queenside.",
            },
            "notes": {
                1: "The king's pawn.",
                2: "Black answers in kind.",
                3: "Develop, and attack e5.",
                4: "Black defends it.",
                5: "The Italian bishop.",
                6: "The Two Knights Defence. A third of club players choose it, the most common move here.",
                7: "Defend e4 and keep the game quiet. 4.Ng5 is the other big move: it hits f7 at once and leads to the Fried Liver, which has its own trap course. The engine rates 4.d3 and 4.Ng5 the same, and 4.d3 keeps the plan of this course.",
                8: "One club player in nine strikes in the centre at once.",
                9: "Take.",
                10: "Nine club players in ten recapture with the knight.",
                11: "Castle, and the rook comes to e1 next to hit e5. Four club players in ten castle here.",
                12: "A quarter of club players pin your knight.",
                13: "The rook hits e5. Your knight on f3 is pinned to the queen, not to the king, and that matters in a moment.",
                14: "Black guards e5 with the pawn. It is the club's most common reply, and it is a mistake.",
                15: "Take anyway. If Black takes your queen with 8...Bxd1, 9.Nxc6+ is a discovered check from the rook on e1, and the knight hits the queen on d8 at the same time.",
                16: "Black takes the knight.",
                17: "And your queen takes the bishop: moving the knight opened the diagonal from d1 to g4. You are a pawn up, and the knight on e5 is pinned to Black's king by your rook.",
                18: "The engine's defence: the knight on d5 steps back to e7 to block the file.",
                19: "The queen joins the rook against the knight on e5.",
                20: "The knight takes your bishop before it is lost.",
                21: "Recapture. You are still a pawn up.",
                22: "Black takes d5 away from your pieces.",
                23: "Develop the knight; the bishop on c1 follows. The plan card says what comes next.",
            },
        },
        {
            "name": "Rousseau Gambit: castle, then d4",
            "slug": "rousseau",
            "note": "One club player in thirty answers 3.Bc4 with 3...f5. Don't take it: 4.d3 keeps the f-file shut, and you castle before you do anything else. When Black's bishop comes to c5, Bg5 and Nd5 chase the queen around, and d4 opens the centre while Black's king is still on e8.",
            "moves": "e4 e5 Nf3 Nc6 Bc4 f5 d3 Nf6 O-O Bc5 Nc3 d6 Bg5 h6 Bxf6 Qxf6 Nd5 Qd8 d4 exd4 exf5",
            "tier": "Plans",
            "drill": True,
            "plan": {
                "tier": "Plans",
                "point": "Material is level, and the centre is open with Black's king still on e8. Your knight on d5 hits c7, and the pawn on f5 takes e6 and g6 away from Black's pieces.",
                "next": [
                    "If Black castles, b4 hits the bishop on c5, and Black has no good square for it.",
                    "Re1+ if the king stays in the centre.",
                    "Keep the knight on d5, where it watches c7, e7 and f6.",
                ],
                "endgame": "If the queens come off early, the pawn on f5 and the knight on d5 still cramp Black. Keep the knight in the centre.",
            },
            "notes": {
                1: "The king's pawn.",
                2: "Black answers in kind.",
                3: "Develop, and attack e5.",
                4: "Black defends it.",
                5: "The Italian bishop.",
                6: "The Rousseau Gambit. One club player in thirty hits your e-pawn with the f-pawn.",
                7: "Keep the centre closed. Not 4.exf5, which a third of club players choose: 4...e4 hits your knight, and club players with White score under 40% after it. The engine rates 4.exf5 more than a pawn worse than 4.d3.",
                8: "Nearly four club players in ten bring the knight out.",
                9: "Castle. Not 5.Bg5 or 5.Nc3, which half of club players choose: after 5.Nc3 fxe4 6.dxe4 Bb4 Black pins your knight and is fine, and 5.Bg5 h6 6.Bxf6 Qxf6 gives Black the bishop pair. The engine rates castling better than either by more than half a pawn.",
                10: "A third of club players put the bishop on c5.",
                11: "Develop, and add a second guard to e4.",
                12: "The most common reply.",
                13: "Pin the knight on f6 to the queen. Almost half of club players play it here.",
                14: "A third of club players ask the bishop at once.",
                15: "Take. The queen has to recapture.",
                16: "Black's queen comes to f6.",
                17: "The knight jumps forward and hits the queen and the pawn on c7.",
                18: "Nearly nine club players in ten retreat to d8.",
                19: "Now d4 hits the bishop on c5 and opens the centre while Black's king is still on e8. The engine rates it far ahead of anything else here.",
                20: "Black takes.",
                21: "Take the f-pawn. The plan card says what comes next.",
            },
        },
    ],
    "deep": {
        "name": "Deep dive: the Pianissimo after d4",
        "slug": "pianissimo-deep",
        "note": "The first chapter carried on. Black holds the centre with ...Bb6, your knight hits the bishop from h4, and the centre locks with d5. Then each side plays on its own wing.",
        "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5 Nbd2 O-O Re1 a6 Nf1 b5 Bb3 h6 Ng3 Bg6 d4 Bb6 Nh4 Kh7 Be3 Na5 Bc2 c5 d5",
        "tier": "Plans",
        "drill": True,
        "plan": {
            "tier": "Mastery",
            "structure": "mar-del-plata-locked-chain",
            "point": "The centre is locked: your pawns on c3, d5 and e4 against Black's on c5, d6 and e5. Black's knight on a5 has no way back to the centre except b7, and your pieces are already pointed at the kingside.",
            "next": [
                "Nhf5: the knight lands on f5, where no Black pawn can chase it.",
                "Qf3 or Qd2, and the queen joins the knights.",
                "If Black plays ...c4 to open the c5 square, b3 or b4 keeps the queenside closed.",
                "f4 later, once the pieces are in place: it is the break that opens lines toward Black's king.",
            ],
            "endgame": "In the locked centre, a knight is better than a bishop that bites on its own pawns. Keep your knights.",
        },
        "notes": {
            26: "The bishop steps back from the pawn on d4 and keeps pressure on it.",
            27: "The knight hits the bishop on g6 and heads for f5.",
            28: "The king steps out of the knight's way and covers g6.",
            29: "Develop the last minor piece and face Black's bishop on b6.",
            30: "The knight hits your bishop on b3.",
            31: "Retreat to c2. From there the bishop still looks at the kingside.",
            32: "Black hits d4 again.",
            33: "Close the centre. The knight on a5 is cut off from the kingside, and the game is about the wings now. The plan card says what comes next.",
        },
    },
    "branches": {

        # ── your second move ───────────────────────────────────────────────
        "e4 e5": [
            {"san": "Nc3", "severity": "playable", "tier": "Mastery",
             "name": "Vienna Game",
             "why": "The Vienna develops the other knight first and keeps the f-pawn free for f2–f4. The course plays 2.Nf3, which attacks e5 at once and leads to the quiet Italian setup.",
             "see": "vienna"},
        ],

        # ── your third move ────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6": [
            {"san": "Bb5", "severity": "playable", "tier": "Mastery",
             "name": "Ruy Lopez",
             "why": "The Spanish bishop. It attacks the knight that defends e5 instead of f7, and it is the masters' most common move here. The course plays 3.Bc4: a smaller book, and one plan for most of Black's replies.",
             "see": "ruylopez"},
        ],

        # ── Black's third move ─────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4": [
            {"san": "Nd4", "severity": "inaccuracy", "tier": "Foundation",
             "name": "Blackburne Shilling Gambit",
             "why": "One club player in twenty-five sets this trap. The knight leaves e5 hanging on purpose: 4.Nxe5? Qg5 hits your knight and g2 at once, and a quarter of club players walk into it. Take the knight instead: 4.Nxd4 exd4 5.O-O, and Black has spent two moves to swap a knight and double a pawn.",
             "line": "Nxd4 exd4 O-O",
             "see": "blackburneshilling"},
            {"san": "Be7", "severity": "playable", "tier": "Structure",
             "name": "Hungarian Defence",
             "why": "One club player in thirty. The bishop stays home to guard the kingside, which keeps Black solid and passive. Play your setup: 4.d3 Nf6 5.O-O O-O 6.Re1, the same position the Two Knights reaches when Black meets d3 with ...Be7.",
             "line": "d3 Nf6 O-O O-O Re1"},
        ],

        # ── your fourth move against the Two Knights ───────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Nf6": [
            {"san": "Ng5", "severity": "playable", "tier": "Plans",
             "name": "Knight Attack",
             "why": "The knight hits f7 with the bishop. After 4...d5 5.exd5 Nxd5? 6.Nxf7 is the Fried Liver, but more club players answer 5...Na5, 5...Nd4 or 5...b5 and White scores worse there than after 4.d3. The engine rates 4.Ng5 and 4.d3 the same; the course plays 4.d3 and keeps one plan. The Fried Liver course has 4.Ng5.",
             "see": "friedliver"},
            {"san": "Nc3", "severity": "playable", "tier": "Structure",
             "name": "Four Knights",
             "why": "A sixth of club players develop the other knight, and it leaves e4 to the fork trick: 4...Nxe4! 5.Nxe4 d5 wins the piece back and gives Black the centre. Guard e4 with the pawn instead."},
            {"san": "O-O", "severity": "playable", "tier": "Structure",
             "why": "Castling leaves e4 unguarded. 4...Nxe4 takes it, and the engine rates castling a third of a pawn worse than 4.d3."},
        ],

        # ── Black's fourth move after 4.d3 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Nf6 d3": [
            {"san": "Bc5", "severity": "playable", "tier": "Foundation",
             "why": "Half of club players put the bishop on c5. 5.c3 and you are in the Giuoco Pianissimo, the course's first chapter: the same position as 3...Bc5 4.c3 Nf6 5.d3.",
             "line": "c3 d6 O-O",
             "see": "italian#pianissimo"},
            {"san": "h6", "severity": "playable", "tier": "Foundation",
             "why": "One club player in seven. Castle, and after 5...Bc5 6.c3 the position is the ...h6 chapter's.",
             "line": "O-O Bc5 c3",
             "see": "italian#h6"},
            {"san": "Be7", "severity": "playable", "tier": "Structure",
             "why": "One club player in ten keeps the bishop home. Castle, Re1 and c3: the setup is the same, and the bishop on e7 does not hit f2.",
             "line": "O-O O-O Re1 d6 c3"},
            {"san": "d6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "It shuts in the bishop on f8 and leaves f7 short of defenders. 5.Ng5 hits f7 with knight and bishop, and 5...d5 6.exd5 opens the centre with Black's king still at home.",
             "line": "Ng5 d5 exd5"},
            {"san": "Bb4+", "severity": "playable", "tier": "Structure",
             "why": "A check that changes little. 5.c3 blocks it with gain of time, and the bishop has to move again.",
             "line": "c3 Bc5 O-O"},
        ],

        # ── Black's sixth move after 4...d5 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 d5 exd5 Nxd5 O-O": [
            {"san": "Be6", "severity": "playable", "tier": "Structure",
             "why": "One club player in five guards the knight on d5 with the bishop. 7.Ng5 hits the bishop, and 7...Qd7 8.Nxe6 Qxe6 9.Nc3 gives you the bishop pair.",
             "line": "Ng5 Qd7 Nxe6 Qxe6 Nc3"},
            {"san": "Bc5", "severity": "playable", "tier": "Structure",
             "why": "One club player in six. The bishop aims at f2. 7.Re1 O-O 8.Nxe5, and the rook and knight go after e5 while Black's king has just castled.",
             "line": "Re1 O-O Nxe5"},
            {"san": "Be7", "severity": "playable", "tier": "Structure",
             "why": "The masters' main move. 7.Re1 and Black has to guard e5: 7...f6 8.d4 strikes at once, as in Abdusattorov against Van Foreest, the model game.",
             "line": "Re1 f6 d4"},
        ],

        # ── Black's seventh move after 7.Re1 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 d5 exd5 Nxd5 O-O Bg4 Re1": [
            {"san": "Be7", "severity": "playable", "tier": "Plans",
             "why": "Black develops and leaves e5 to the rook. 8.h3 Bh5 9.g4 Bg6 10.Nxe5: once the bishop has left the pin, the knight takes e5 for free.",
             "line": "h3 Bh5 g4 Bg6 Nxe5"},
            {"san": "Bd6", "severity": "playable", "tier": "Structure",
             "why": "The bishop guards e5 and blocks the d-pawn. 8.h3 asks the pinning bishop, and Black has to decide about the pin before castling.",
             "line": "h3 Bh5 Nbd2"},
            {"san": "Qd6", "severity": "playable", "tier": "Structure",
             "why": "Black guards e5 with the queen and gets ready to castle long. 8.Nbd2 develops and keeps the pin harmless.",
             "line": "Nbd2 O-O-O h3"},
            {"san": "Bxf3", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black gives up the bishop for your knight and lets your queen in. 8.Qxf3 hits the knight on d5 and the pawn on f7 at once.",
             "line": "Qxf3"},
        ],

        # ── Black's eighth move after 8.Nxe5 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 d5 exd5 Nxd5 O-O Bg4 Re1 f6 Nxe5": [
            {"san": "Bxd1", "severity": "blunder", "tier": "Foundation",
             "why": "Black takes the queen and loses more. 9.Nxc6+ is a discovered check from the rook on e1, and the knight attacks Black's queen: 9...Kd7 10.Nxd8 Rxd8 11.Bxd5, and you are a piece up.",
             "line": "Nxc6+ Kd7 Nxd8 Rxd8 Bxd5"},
            {"san": "fxe5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Taking with the pawn opens the e-file toward Black's own king. 9.Qxg4 and you are a pawn up, with Black's king still on e8.",
             "line": "Qxg4"},
        ],

        # ── your fourth move against 3...Bc5 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5": [
            {"san": "b4", "severity": "playable", "tier": "Mastery",
             "name": "Evans Gambit",
             "why": "The Evans Gambit gives a pawn to win time for c3 and d4. It is sound, and it asks you to know a lot of theory. The course plays 4.c3, which gets the same pawn to c3 without the sacrifice."},
            {"san": "d3", "severity": "playable", "tier": "Structure",
             "why": "A fifth of club players play this, and it usually transposes: 4...Nf6 5.c3 is the Pianissimo. The course plays 4.c3 first, so that d4 is ready at once against 4...d6."},
        ],

        # ── Black's fourth move after 4.c3 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3": [
            {"san": "h6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "One club player in seventeen. As against 4...d6, there is no knight on f6 to hit e4, so 5.d4 comes at once: 5...exd4 6.cxd4 Bb4+ 7.Nc3 and you have the centre.",
             "line": "d4 exd4 cxd4 Bb4+ Nc3"},
            {"san": "a6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black makes room for the bishop and gives you a free move in the centre. 5.d4 exd4 6.cxd4 Ba7 7.O-O, and your pawns on d4 and e4 are ready to go forward.",
             "line": "d4 exd4 cxd4 Ba7 O-O"},
            {"san": "Qe7", "severity": "inaccuracy", "tier": "Structure",
             "why": "The queen guards e5 and gets in the way of the bishop on f8. 5.d4 Bb6 and you have gained the centre with time.",
             "line": "d4 Bb6 O-O"},
        ],

        # ── your fifth move against 4...Nf6 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6": [
            {"san": "d4", "severity": "playable", "tier": "Mastery",
             "name": "Giuoco Piano",
             "why": "A little over half of club players play this, the classical Giuoco Piano. 5...exd4 6.cxd4 Bb4+ and the centre opens with a lot of theory behind it; the engine rates it no better than 5.d3. The course plays 5.d3 and keeps the centre closed."},
            {"san": "O-O", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Castling leaves e4 unguarded. 5...Nxe4 takes it, and the engine rates castling half a pawn worse than 5.d3."},
        ],

        # ── Black's fifth move after 5.d3 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3": [
            {"san": "h6", "severity": "playable", "tier": "Foundation",
             "why": "One club player in six. Castle: after 6.O-O d6 the position is the ...h6 chapter's, reached by another move order.",
             "line": "O-O d6 Nbd2",
             "see": "italian#h6"},
            {"san": "d5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black strikes before castling, and f7 pays for it. 6.exd5 Nxd5 7.Qb3 hits the knight on d5 and the pawn on f7 at once.",
             "line": "exd5 Nxd5 Qb3"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Black makes room for ...Ba7. Castle and carry on with the plan: Re1, Nbd2 and the knight tour.",
             "line": "O-O d6 Re1"},
            {"san": "Ng4", "severity": "playable", "tier": "Foundation",
             "why": "The knight jumps at f2 with the bishop behind it. 6.O-O and f2 is guarded twice; then h3 sends the knight back.",
             "line": "O-O O-O h3"},
        ],

        # ── Black's sixth move after 6.O-O (5...d6) ────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O": [
            {"san": "O-O", "severity": "playable", "tier": "Structure",
             "why": "Black castles. It is the same position as the second chapter, which plays 7.h3 and meets ...Be6 by taking on e6.",
             "line": "h3 Be6 Bxe6",
             "see": "italian#pianissimo-castles"},
            {"san": "h6", "severity": "playable", "tier": "Foundation",
             "why": "One club player in six. It is the ...h6 chapter's position: 7.Nbd2 and the knight starts its tour.",
             "line": "Nbd2 O-O Re1",
             "see": "italian#h6"},
            {"san": "Be6", "severity": "playable", "tier": "Structure",
             "why": "One club player in eleven offers the bishop trade. Take it: 7.Bxe6 fxe6 8.Qb3 hits e6 and b7 at once.",
             "line": "Bxe6 fxe6 Qb3"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Black makes room for ...Ba7. 7.a4 keeps ...b5 from coming with tempo, and the plan carries on.",
             "line": "a4 O-O Re1"},
        ],

        # ── Black's seventh move after 7.h3 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3": [
            {"san": "Bxf3", "severity": "playable", "tier": "Structure",
             "why": "One club player in ten gives up the bishop. 8.Qxf3 and you have the bishop pair, with the queen aimed at f7.",
             "line": "Qxf3 O-O Nd2"},
        ],

        # ── your eighth move after 7...Bh5 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5": [
            {"san": "g4", "severity": "playable", "tier": "Plans",
             "why": "It breaks the pin and weakens your king for good: f4 and h4 can never be guarded by a pawn again. Club players who play it score badly. The course keeps g4 for later, when the knight is on g3 and the move comes with a point."},
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "why": "A fifth of club players pin back. 8...h6 9.Be3 Bxe3 10.fxe3 and the trade has doubled your e-pawns. The engine rates it a third of a pawn worse than 8.Nbd2."},
        ],

        # ── Black's eighth move after 8.Nbd2 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5 Nbd2": [
            {"san": "Qd7", "severity": "playable", "tier": "Structure",
             "why": "One club player in five gets ready to castle long. 9.Re1 and the knight tour carries on; if Black castles long, your pawns go forward on the queenside.",
             "line": "Re1 O-O-O Nf1"},
            {"san": "h6", "severity": "playable", "tier": "Structure",
             "why": "Black makes room for the bishop's retreat. 9.Re1 and 10.Nf1 as in the chapter.",
             "line": "Re1 O-O Nf1"},
        ],

        # ── Black's ninth move after 9.Re1 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5 Nbd2 O-O Re1": [
            {"san": "Re8", "severity": "playable", "tier": "Structure",
             "why": "Black guards e5 a second time. Carry on with the tour: 10.Nf1 and 11.Ng3.",
             "line": "Nf1 h6 Ng3"},
            {"san": "Na5", "severity": "playable", "tier": "Structure",
             "why": "The knight goes after your bishop. Let it: 10.Bb5 and the bishop stays on the board, and Black's knight on a5 is far from the kingside.",
             "line": "Bb5 a6 Ba4"},
        ],

        # ── your eleventh move after 10...b5 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5 Nbd2 O-O Re1 a6 Nf1 b5": [
            {"san": "Ng3", "severity": "blunder", "tier": "Foundation",
             "why": "The knight goes on with the tour and forgets the bishop. 11...Bxf3 12.Qxf3 bxc4 and Black has won a piece. Retreat the bishop first."},
        ],

        # ── your twelfth move after 11...h6 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5 Nbd2 O-O Re1 a6 Nf1 b5 Bb3 h6": [
            {"san": "g4", "severity": "playable", "tier": "Mastery",
             "why": "The engine's first choice by a tenth of a pawn: 12.g4 Bg6 13.Ng3 and the knight lands with the bishop already driven back. The course plays 12.Ng3 first, so your king keeps its pawns."},
        ],

        # ── Black's thirteenth move after 13.d4 ────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O Bg4 h3 Bh5 Nbd2 O-O Re1 a6 Nf1 b5 Bb3 h6 Ng3 Bg6 d4": [
            {"san": "exd4", "severity": "playable", "tier": "Structure",
             "why": "Black gives up the centre. 14.cxd4 and you have the pawn duo on d4 and e4, with the c-file open for your rook.",
             "line": "cxd4 Bb6 Nh4"},
            {"san": "Re8", "severity": "blunder", "tier": "Foundation",
             "why": "Black forgets the bishop on c5. 14.dxc5 dxc5 and the d-file opens with your queen facing Black's: you are a piece up.",
             "line": "dxc5 dxc5 Bc2"},
        ],

        # ── Black's seventh move after 7.h3 (both castled) ─────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 O-O O-O": [
            {"san": "d5", "severity": "playable", "tier": "Structure",
             "why": "One club player in five breaks at once. 7.exd5 Nxd5 8.Re1 and the rook hits e5, which only the knight on c6 defends.",
             "line": "exd5 Nxd5 Re1"},
            {"san": "h6", "severity": "playable", "tier": "Structure",
             "why": "One club player in five. 7.Nbd2 d6 8.Re1 and the knight tour follows.",
             "line": "Nbd2 d6 Re1"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Black makes room for ...Ba7. 7.Bb3 sidesteps ...b5 and keeps the bishop on its diagonal.",
             "line": "Bb3 d6 Nbd2"},
        ],

        # ── your seventh move (both castled) ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 O-O O-O d6": [
            {"san": "Re1", "severity": "playable", "tier": "Structure",
             "why": "One club player in nine. It is fine, and 7...Bg4 pins your knight before you have played h3. The course plays 7.h3 first."},
            {"san": "d4", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Too early. 7...Bb6 and Black's pieces are ready for the open centre while yours are not: the knight on b1 and the bishop on c1 are still at home, and the engine rates it more than half a pawn worse than 7.h3. In this course d4 waits until the rook stands on e1 and the queen's knight has finished its tour."},
        ],

        # ── Black's seventh move after 7.h3 (both castled) ─────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 O-O O-O d6 h3": [
            {"san": "h6", "severity": "playable", "tier": "Structure",
             "why": "One club player in five. 8.Re1 a6 9.a4 and the queenside plan of the chapter carries on.",
             "line": "Re1 a6 a4"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "One club player in six. 8.a4 keeps ...b5 from coming with tempo.",
             "line": "a4 Ba7 Re1"},
            {"san": "Na5", "severity": "playable", "tier": "Structure",
             "why": "The knight goes after your bishop. 8.Bb5 keeps it: 8...a6 9.Ba4 b5 10.Bc2 and the bishop still looks at the kingside.",
             "line": "Bb5 a6 Ba4 b5 Bc2"},
        ],

        # ── your eighth move against 7...Be6 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 O-O O-O d6 h3 Be6": [
            {"san": "Re1", "severity": "blunder", "tier": "Foundation",
             "why": "The natural move drops a pawn at least. 8...Nxe4! and the pawn on d3 cannot guard both e4 and your bishop: 9.dxe4 Bxc4, or 9.Rxe4 d5 and the pawn forks your rook and bishop."},
            {"san": "Nbd2", "severity": "playable", "tier": "Structure",
             "why": "Just as good. 8...Bxc4 9.Nxc4 and the knight is on its way to e3. The course takes on e6 at once, because doubled pawns last all game."},
        ],

        # ── Black's fifth move after 5.d4 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4": [
            {"san": "Bb6", "severity": "playable", "tier": "Structure",
             "why": "Black keeps the pawn on e5. 6.dxe5 Nxe5 7.Nxe5 dxe5 8.Qh5 hits e5 and f7 at once.",
             "line": "dxe5 Nxe5 Nxe5 dxe5 Qh5"},
        ],

        # ── Black's sixth move after 6.cxd4 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4": [
            {"san": "Bb6", "severity": "playable", "tier": "Structure",
             "why": "Nearly half of club players retreat the bishop, and it is the better choice. 7.Nc3 Nf6 8.O-O O-O 9.h3, and you have two pawns in the centre against one.",
             "line": "Nc3 Nf6 O-O O-O h3"},
        ],

        # ── your seventh move after 6...Bb4+ ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb4+": [
            {"san": "Bd2", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Three club players in ten block with the bishop. 7...Bxd2+ 8.Qxd2 Nf6 and the trade has taken the sting out of your centre. Block with the knight."},
        ],

        # ── Black's seventh move after 7.Nc3 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb4+ Nc3": [
            {"san": "Nf6", "severity": "playable", "tier": "Structure",
             "why": "One club player in five. 8.O-O O-O 9.Nd5, and the knight hits the bishop on b4 and the knight on f6, as in the chapter.",
             "line": "O-O O-O Nd5"},
            {"san": "Bxc3+", "severity": "playable", "tier": "Structure",
             "why": "One club player in six takes at once. 8.bxc3 Nf6 9.O-O and you have three pawns in the centre and the bishop pair.",
             "line": "bxc3 Nf6 O-O"},
        ],

        # ── Black's eighth move after 8.O-O ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb4+ Nc3 Bg4 O-O": [
            {"san": "Bxc3", "severity": "playable", "tier": "Structure",
             "why": "Black takes the knight. 9.bxc3 Nf6 10.Bd3, and your pawns on c3, d4 and e4 control the centre.",
             "line": "bxc3 Nf6 Bd3"},
            {"san": "Qf6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The queen hits d4 and f3. 9.Nd5 attacks it and c7 at once.",
             "line": "Nd5"},
            {"san": "Nge7", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black develops toward g6 and leaves d5 unguarded. 9.d5 hits the knight on c6, and the bishop on b4 is still loose.",
             "line": "d5"},
        ],

        # ── Black's ninth move after 9.Nd5 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb4+ Nc3 Bg4 O-O Nf6 Nd5": [
            {"san": "O-O", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black castles and leaves both pieces attacked. 10.Bg5 adds to the pressure on the knight on f6, which guards nothing but h7.",
             "line": "Bg5"},
        ],

        # ── your fourth move against 3...h6 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6": [
            {"san": "d4", "severity": "playable", "tier": "Structure",
             "why": "A quarter of club players open the centre at once, and the engine rates it as good as castling. The course castles and keeps the setup."},
            {"san": "Nc3", "severity": "playable", "tier": "Structure",
             "why": "One club player in six. It blocks the c-pawn, so c3 and d4 are gone from the plan."},
        ],

        # ── Black's fourth move after 4.O-O ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6 O-O": [
            {"san": "Bc5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "One club player in five puts the bishop out before the knight. With no knight on f6 to hit e4, 5.c3 and 6.d4 take the centre with gain of time.",
             "line": "c3 d6 d4 exd4 cxd4 Bb6 Nc3"},
            {"san": "d6", "severity": "playable", "tier": "Structure",
             "why": "One club player in eleven. Again there is no knight on f6, so 5.c3 and d4 next.",
             "line": "c3 Nf6 d4"},
        ],

        # ── your fifth move after 4...Nf6 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6": [
            {"san": "d4", "severity": "playable", "tier": "Mastery",
             "why": "The engine's first choice, a fifth of a pawn ahead of 5.d3. 5...exd4 6.e5 opens the game at once. The course plays 5.d3, which reaches the same position as the Two Knights with 4.d3 h6."},
        ],

        # ── Black's fifth move after 5.d3 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3": [
            {"san": "d6", "severity": "playable", "tier": "Structure",
             "why": "One club player in seven. 6.c3 and the setup carries on; if the bishop comes to c5 later, it is the chapter's position.",
             "line": "c3 Be7 Re1"},
            {"san": "Be7", "severity": "playable", "tier": "Structure",
             "why": "The bishop stays home. 6.c3 and Re1, Nbd2: the same plan.",
             "line": "c3 d6 Re1"},
            {"san": "d5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black opens the centre with the king still on e8. 6.exd5 Nxd5 7.Re1 hits e5 at once.",
             "line": "exd5 Nxd5 Re1"},
        ],

        # ── Black's sixth move after 6.c3 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3 Bc5 c3": [
            {"san": "O-O", "severity": "playable", "tier": "Structure",
             "why": "A third of club players castle first. 7.Nbd2 d6 8.Re1 and it is the chapter's position.",
             "line": "Nbd2 d6 Re1"},
            {"san": "a6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "A slow move at the wrong time. 7.d4 hits the bishop and e5 together, and Black has no good way to keep the centre.",
             "line": "d4 Ba7 dxe5"},
        ],

        # ── Black's seventh move after 7.Nbd2 ──────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3 Bc5 c3 d6 Nbd2": [
            {"san": "Bg4", "severity": "playable", "tier": "Structure",
             "why": "A third of club players pin at once. 8.h3 asks the bishop before you have even played Re1.",
             "line": "h3 Bh5 Re1"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Black makes room for ...Ba7. 8.Re1 and the knight tour.",
             "line": "Re1 O-O Nf1"},
        ],

        # ── Black's eighth move after 8.Re1 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3 Bc5 c3 d6 Nbd2 O-O Re1": [
            {"san": "Be6", "severity": "playable", "tier": "Structure",
             "why": "One club player in six offers the bishop trade. 9.b4 Bb6 10.Bxe6 fxe6 11.Nc4, and the knight goes after the bishop on b6.",
             "line": "b4 Bb6 Bxe6 fxe6 Nc4"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "One club player in six. 9.Nf1 and the knight goes round to g3.",
             "line": "Nf1 Be6 Bxe6"},
            {"san": "Ng4", "severity": "playable", "tier": "Structure",
             "why": "The knight hits f2. 9.Re2 guards it, and h3 sends the knight back next.",
             "line": "Re2"},
        ],

        # ── your tenth move after 9...Bh5 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3 Bc5 c3 d6 Nbd2 O-O Re1 Bg4 h3 Bh5": [
            {"san": "Nf1", "severity": "playable", "tier": "Structure",
             "why": "Straight into the knight tour. It is fine; the engine prefers to gain space with 10.b4 first, while the bishop on c5 is a target."},
        ],

        # ── your fourth move against 3...d6 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 d6": [
            {"san": "Nc3", "severity": "playable", "tier": "Plans",
             "why": "One club player in seven develops the knight. It is fine, and after 4...Bg4 5.h3 Bh5? it sets up Legal's Mate with 6.Nxe5. The course plays 4.c3, which keeps d4 and Qb3 ready.",
             "see": "legalsmate"},
            {"san": "d3", "severity": "playable", "tier": "Structure",
             "why": "The most common club move, and a quiet one. The engine rates it a quarter of a pawn worse than 4.c3, which prepares d4 and Qb3."},
        ],

        # ── Black's fourth move after 4.c3 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 d6 c3": [
            {"san": "Be6", "severity": "playable", "tier": "Structure",
             "why": "One club player in six offers the bishop trade. 5.Bxe6 fxe6 6.Qb3 hits e6 and b7 at once.",
             "line": "Bxe6 fxe6 Qb3"},
            {"san": "Nf6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "One club player in seven. With the bishop on f8 still shut in, 5.Ng5 hits f7 twice: 5...d5 6.exd5 Nxd5 7.d4 and Black is in trouble.",
             "line": "Ng5 d5 exd5 Nxd5 d4"},
            {"san": "h6", "severity": "playable", "tier": "Structure",
             "why": "One club player in eight. 5.d4 and you have the centre.",
             "line": "d4 Nf6 Qb3"},
            {"san": "Be7", "severity": "playable", "tier": "Structure",
             "why": "One club player in eight. 5.d4 takes the centre, and 5...Nf6 6.d5 sends the knight back.",
             "line": "d4 Nf6 d5"},
        ],

        # ── your fifth move after 4...Bg4 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 d6 c3 Bg4": [
            {"san": "h3", "severity": "playable", "tier": "Structure",
             "why": "Asking the bishop is good too, and calmer. The course plays 5.Qb3 because the bishop has left b7 unguarded right now."},
            {"san": "d3", "severity": "playable", "tier": "Structure",
             "why": "The quiet setup. It is playable, and the engine rates 5.Qb3 better by a fifth of a pawn."},
        ],

        # ── Black's fifth move after 5.Qb3 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 d6 c3 Bg4 Qb3": [
            {"san": "Bxf3", "severity": "blunder", "tier": "Foundation",
             "why": "One club player in ten takes the knight and walks into mate. 6.Bxf7+ Ke7 7.Qe6#: the bishop on f7 guards e6, and Black's own pieces block the king.",
             "line": "Bxf7+ Ke7 Qe6#"},
            {"san": "Nh6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The knight guards f7 and leaves b7. 6.Qxb7 and the rook on a8 is attacked.",
             "line": "Qxb7"},
            {"san": "Na5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The knight hits your queen, and f7 falls with check: 6.Bxf7+ Ke7 7.Qa4 and the knight on a5 is attacked too.",
             "line": "Bxf7+ Ke7 Qa4"},
            {"san": "Be6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The bishop comes back to guard f7 and b7 is lost. 6.Bxe6 fxe6 7.Qxb7.",
             "line": "Bxe6 fxe6 Qxb7"},
        ],

        # ── Black's seventh move after 7.Qa6 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 d6 c3 Bg4 Qb3 Qd7 Qxb7 Rb8 Qa6": [
            {"san": "Bxf3", "severity": "playable", "tier": "Structure",
             "why": "A third of club players take on f3. 8.gxf3: your queen cannot recapture from a6, and the pawn on f3 takes e4 out of Black's reach. Then d3, Be3 and Nd2.",
             "line": "gxf3 Nf6 d3"},
            {"san": "Nf6", "severity": "playable", "tier": "Structure",
             "why": "Black develops. 8.d3 guards e4 and opens your bishop's diagonal.",
             "line": "d3 Bxf3 gxf3"},
        ],

        # ── your fourth move against 3...f5 ────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 f5": [
            {"san": "exf5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "A third of club players take, and they score under 40% after it. 4...e4 hits your knight and Black gets the centre. Keep the pawn on e4 with 4.d3."},
            {"san": "d4", "severity": "playable", "tier": "Structure",
             "why": "The engine likes it as much as 4.d3: 4...exd4 5.e5 and the knight has no f6. The course plays 4.d3, which keeps the setup."},
        ],

        # ── Black's fourth move after 4.d3 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 f5 d3": [
            {"san": "Bc5", "severity": "playable", "tier": "Structure",
             "why": "More than a quarter of club players. 5.O-O Nf6 6.Nc3 is the chapter's position.",
             "line": "O-O Nf6 Nc3"},
            {"san": "f4", "severity": "inaccuracy", "tier": "Structure",
             "why": "Black takes space and gives up e4. 5.d4 hits e5 and opens the bishop on c1 toward the pawn on f4.",
             "line": "d4"},
            {"san": "fxe4", "severity": "inaccuracy", "tier": "Foundation",
             "why": "One club player in ten takes, and opens the f-file toward f7. 5.dxe4 Nf6 6.Ng5 hits f7 twice.",
             "line": "dxe4 Nf6 Ng5"},
        ],

        # ── your fifth move after 4...Nf6 ──────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 f5 d3 Nf6": [
            {"san": "Ng5", "severity": "inaccuracy", "tier": "Structure",
             "why": "One club player in six. 5...d5 6.exd5 Na5 and Black hits your bishop and gets the centre."},
        ],

        # ── Black's fifth move after 5.O-O ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 f5 d3 Nf6 O-O": [
            {"san": "fxe4", "severity": "playable", "tier": "Structure",
             "why": "One club player in six takes. 6.dxe4 and the bishop on c4 eyes f7 and g8; Black has to watch for Ng5.",
             "line": "dxe4 Bc5 Nc3"},
            {"san": "d6", "severity": "playable", "tier": "Structure",
             "why": "One club player in eight. 6.Nc3 and Bg5 next, as in the chapter.",
             "line": "Nc3 Be7 Bg5"},
            {"san": "f4", "severity": "playable", "tier": "Structure",
             "why": "One club player in eight. 6.d4 and the centre opens toward the pawn on f4.",
             "line": "d4 exd4 Bxf4"},
        ],

        # ── Black's sixth move after 6.Nc3 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 f5 d3 Nf6 O-O Bc5 Nc3": [
            {"san": "f4", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black takes space and leaves d4 to you. 7.d4 hits the bishop and the centre opens with Black's king on e8.",
             "line": "d4 Bxd4 Nxd4"},
            {"san": "Na5", "severity": "playable", "tier": "Structure",
             "why": "The knight goes after your bishop. 7.Bb5 keeps it, and the knight on a5 is out of play.",
             "line": "Bb5 c6 Ba4"},
            {"san": "fxe4", "severity": "playable", "tier": "Structure",
             "why": "One club player in ten. 7.Nxe4 trades off a defender, and 7...Nxe4 8.dxe4 opens your queen's way to d5 and h5.",
             "line": "Nxe4 Nxe4 dxe4"},
        ],

        # ── Black's seventh move after 7.Bg5 ───────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 f5 d3 Nf6 O-O Bc5 Nc3 d6 Bg5": [
            {"san": "Na5", "severity": "playable", "tier": "Structure",
             "why": "A quarter of club players hit your bishop. 8.Bxf6 Qxf6 9.Nd5 and the queen is attacked again.",
             "line": "Bxf6 Qxf6 Nd5 Qd8 b4"},
            {"san": "f4", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black closes the f-file and gives you d5. 8.Nd5 hits the knight on f6 a second time.",
             "line": "Nd5"},
        ],

        # ── Black's tenth move after 10.d4 ─────────────────────────────────
        "e4 e5 Nf3 Nc6 Bc4 f5 d3 Nf6 O-O Bc5 Nc3 d6 Bg5 h6 Bxf6 Qxf6 Nd5 Qd8 d4": [
            {"san": "Bxd4", "severity": "playable", "tier": "Structure",
             "why": "Black takes with the bishop. 11.Nxd4 exd4 12.Qh5+ and the king has to move.",
             "line": "Nxd4 exd4 Qh5+"},
            {"san": "fxe4", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Black ignores the bishop. 11.dxc5 and the knight on f3 is attacked, but you are a piece up.",
             "line": "dxc5 exf3 Qxf3"},
        ],
    },
    "games": [
        {
            "id": "pikula-lajthajm-2006",
            "name": "Pikula vs Lajthajm, 2006: the knight tour and d4",
            "tier": "Plans",
            "note": "The first chapter's position, reached through the Two Knights. White plays h3, Re1 and the knight tour, trades queens, and then pushes d4 with every piece ready. The extra space and the better minor pieces win a long endgame.",
            "moves": (
                "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O d6 c3 Bg4 h3 Bh5 Re1 a6 Bb3 Ba7 Nbd2 O-O "
                "Nf1 Bxf3 Qxf3 Kh8 Bg5 h6 Bxf6 Qxf6 Qxf6 gxf6 Ng3 Ne7 Rad1 Rad8 d4 b5 Kf1 Kg7 "
                "Rd3 Kg6 Bd1 Bb6 Nh5 exd4 cxd4 Kh7 Bg4 Kh8 Nxf6 Ba5 Rc1 Kg7 Nh5+ Kh8 Rc2 f5 "
                "exf5 Nxf5 Bxf5 Rxf5 g4 Rf7 Re2 Rdf8 f4 Kh7 d5 Bb6 Re4 a5 f5 Rc8 Re6 b4 Nf6+ Kg7 "
                "Ne4 a4 Rg6+ Kf8 Rxh6 Ke7 Re6+ Kf8 f6"
            ),
            "notes": {
                12: "The pin, as in the first chapter. The game reached it by 3...Nf6 4.d3 Bc5 5.O-O d6 6.c3.",
                13: "Ask the bishop.",
                15: "The rook guards e4 and clears f1 for the knight.",
                17: "The bishop steps back before ...b5 or ...Na5 can hit it.",
                19: "The knight starts its tour.",
                21: "And it goes round to f1. Black gives up the bishop for the knight on f3 before the other knight reaches g3.",
                23: "Recapture with the queen. You have the bishop pair, and the queen eyes f6 and f7.",
                25: "Pin the knight on f6 to the queen.",
                27: "Take. After the queens come off, Black's kingside pawns are broken.",
                29: "Trade queens. Black's pawns on f6, f7 and h6 are split and slow.",
                31: "The knight arrives on g3, aiming at f5 and h5.",
                35: "Now d4, with every piece ready: the rook on d1 supports it, and Black cannot keep the centre closed.",
                43: "The knight lands on h5 and hits f6.",
                45: "Recapture toward the centre. Your pawns on d4 and e4 control the squares Black's pieces want.",
                49: "The knight takes on f6, and you are a pawn up.",
                65: "The f-pawn goes forward. Your pawns roll toward Black's king.",
                67: "The d-pawn joins in. Black's pieces cannot stop both.",
                75: "Check, and the knight joins the attack on the king.",
                85: "The f-pawn reaches f6, and the game ended here, 1-0.",
            },
        },
        {
            "id": "abdusattorov-vanforeest-2024",
            "name": "Abdusattorov vs Van Foreest, Wijk aan Zee 2024: the e-file and d4",
            "tier": "Plans",
            "note": "The Two Knights with 4.d3 d5, the fifth chapter's road. Black guards e5 with ...f6 after the bishop has gone to e7, so there is no knight sacrifice; instead the bishop drops back to b3, the knight swings to h4, and d4 opens the centre against Black's king.",
            "moves": (
                "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 d5 exd5 Nxd5 O-O Be7 Re1 f6 Bb3 a5 c3 Nb6 Nh4 g6 "
                "a4 Bd6 d4 Qe7 Be3 Bd7 dxe5 fxe5 Nf3 h6 Nbd2 O-O-O Ne4 Bf5 Nfd2 Nd7 Bd5 Nc5 "
                "Qe2 Nb8 Rad1 Nba6 Nxd6+ cxd6 Nc4 Qc7 Qd2"
            ),
            "notes": {
                11: "Castle, and the rook comes to e1 next to hit e5.",
                13: "The rook hits e5.",
                14: "Black guards e5 with the pawn. With the bishop on e7 rather than g4, there is no pin to exploit, so White plays slowly.",
                15: "The bishop steps back to b3, still aimed at g8 and the king.",
                17: "c3 prepares d4.",
                19: "The knight eyes f5 and g6. With the pawn gone from f7, nothing guards g6 but the pawn on h7.",
                21: "a4 stops ...a4 from cramping your bishop.",
                23: "Now d4. Black's king is still in the centre, and the e-file is about to open.",
                25: "Develop the last minor piece.",
                27: "Take, and the e-file and the d-file both open.",
                29: "The knight comes back to the centre.",
                33: "The knight lands on e4 and hits the bishop on d6.",
                37: "The bishop takes the d5 square in the middle of the board.",
                43: "Take the bishop: the dark squares around Black's king are bare.",
                45: "The knight heads for b5 and d6.",
                47: "The queen steps up to d2, and the game ended here, 1-0.",
            },
        },
    ],
    "progression": {
        "arc": "The Italian in this course is one plan played against everything: c3, d3, castle, Re1, the knight to g3, then d4. Learn the plan first, then the moments when d4 comes early and Black pays for a slow move.",
        "stages": [
            {
                "tier": "Foundation",
                "when": "Week one",
                "goal": "Know the setup and the third and fourth moves against every Black reply.",
                "learn": [
                    "The setup: 4.c3 against 3...Bc5, 4.d3 against 3...Nf6, 4.O-O against 3...h6, 4.c3 against 3...d6, 4.d3 against 3...f5.",
                    "Why 4.d3 and not 4.Ng5 against the Two Knights, and where the Fried Liver course comes in.",
                    "The trap set for you: 3...Nd4 4.Nxe5? Qg5. Take the other knight.",
                ],
                "drill": "Play every chapter in Learn and Drill until the first eight moves come without thinking.",
                "mistake": "Castling before guarding e4 against the Two Knights: 4.O-O Nxe4 and the pawn is gone.",
                "ready": "You play the right fourth and fifth moves against every Black reply without stopping to think.",
            },
            {
                "tier": "Structure",
                "when": "Weeks two to six",
                "goal": "Know where every piece goes in the Pianissimo.",
                "learn": [
                    "h3 against ...Bg4, and the knight tour Nb1–d2–f1–g3 that hits the bishop on h5.",
                    "Taking on e6 when Black offers the bishop trade, and what the doubled e-pawns mean.",
                    "The queenside plan with a4 and b4.",
                ],
                "drill": "Play each chapter in Test until every plan card makes sense before you reach it.",
                "mistake": "Playing d4 before the knight has reached g3 and the rook e1. Early, it just opens lines for Black's pieces.",
                "ready": "You can say in one sentence what you want by move twelve of any chapter.",
            },
            {
                "tier": "Plans",
                "when": "Months two to four",
                "goal": "Punish the club's slow moves with an early d4 and the tactics that follow.",
                "learn": [
                    "4.c3 d6 5.d4, and 9.Nd5 against the pins on b4 and g4.",
                    "The Two Knights, 7...f6? 8.Nxe5! against the pin on g4.",
                    "3...d6 4.c3 Bg4 5.Qb3, and 3...f5 4.d3 with castling and d4.",
                ],
                "drill": "Run Punish the blunder on this course until every refutation comes first time, then the Fried Liver and the Blackburne Shilling trap courses.",
                "mistake": "Retreating the bishop too late: after ...b5 or ...Na5, move the bishop before you carry on with the knight tour.",
                "ready": "You have won a game with one of the course's punishments.",
            },
            {
                "tier": "Mastery",
                "when": "Ongoing",
                "goal": "Play the Pianissimo middlegames the way strong players do.",
                "learn": [
                    "The model games: Pikula against Lajthajm for the knight tour and a well-timed d4, Abdusattorov against Van Foreest for the d4 break in the Two Knights.",
                    "The deep dive: what to do once d5 locks the centre.",
                    "The masters' alternatives the deviation panel explains: 5.d4, the Evans Gambit, 4.Ng5.",
                ],
                "drill": "Spar against club opponents from the Play page until you reach the end of your preparation more often than you leave it.",
                "mistake": "Thinking the quiet Italian is a draw. It keeps a small edge for a long time, and the player who knows the plans converts it.",
                "ready": "You have a plan ready for every Black setup by move ten.",
            },
        ],
        "study": "Carlsen, Caruana and So play the Giuoco Pianissimo against the best in the world, and the masters explorer has hundreds of their games in these lines.",
        "next": "The Ruy Lopez is the other 3rd-move bishop course on the site, with 3.Bb5. The Fried Liver course has 4.Ng5 against the Two Knights, if you want the sharp road.",
    },
}
