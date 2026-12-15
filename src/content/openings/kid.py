OPENING = {
    "id": "kid",
    "name": "King's Indian Defence",
    "eco": "E60–E99, A48, B07",
    "section": "indian",
    "orientation": "black",
    "tagline": "One setup against every 1.d4: knight, fianchetto, castle, then break with ...e5, ...c5 or ...f5. Let White build the centre and attack it.",
    "level": "Club → Master",
    "theory": {
        "big_idea": "You meet 1.d4 with the same four moves almost every time: 1...Nf6, ...g6, ...Bg7 and ...d6, and you castle. White is allowed the centre. Your king is safe first, and then a pawn break hits the centre from the side: ...e5 in most chapters, ...c5 against the Sämisch and the Four Pawns, and ...f5 once White closes the centre with d4–d5. The bishop on g7 is what makes every break work, because each time the long diagonal opens it looks straight at d4 and b2. Against the quiet systems without an early e4 (the London, the Colle and the fianchetto) the plan is the same in slow motion: ...Nbd7, ...Re8 and ...e5, and when the d-pawns trade, your rook is already on the open file.",
        "structure": "Three structures cover most of this course. When White answers ...e5 with d4–d5, the centre locks: White's pawns on c4, d5 and e4, yours on d6 and e5. That is the Mar del Plata chain. White's pawns point at the queenside and yours at the kingside, so White breaks with c4–c5 and you break with ...f5, and both sides attack on the wing their pawns point at. When you play ...c5 and ...e6 and White keeps the pawn on d5, the e-file opens after ...exd5 and you get a Benoni structure: White has a central majority, you have a queenside majority with ...b5 as the break, and the bishop on g7 bites on the long diagonal. Against the London, the Colle and the fianchetto, ...e5 usually ends with the d-pawns traded: White keeps a pawn on e3 or e4, you keep one on e5, the d-file is open, and your knights head for c5 and d3 or the f4-square.",
        "white_plans": [
            "Classical (5.Nf3 and 6.Be2): castle, close the centre with d4–d5 when you play ...e5, then attack the queenside with b4 and c5.",
            "Sämisch (5.f3 and 6.Be3): prop up e4 with the f-pawn, line up Qd2 and Bh6 to trade your bishop, and often castle long.",
            "Four Pawns (5.f4): take all the space there is and push e4–e5 before your pieces can hit the centre.",
            "London, Colle and fianchetto: develop quietly, keep the pawn on d4, and give you nothing to hit.",
            "Jobava, 150 Attack and Pirc lines with Nc3, e4 and Qd2: Bh6 to trade your bishop, castle long and storm with h4–h5.",
        ],
        "black_plans": [
            "Castle early. Every chapter puts your king on g8 within six moves, except against Qd2 with Bh6, where you keep the king in the middle until you know which side White castles.",
            "Hit the centre with a pawn: ...e5 in most chapters, ...c5 against the Sämisch and the Four Pawns.",
            "When White closes the centre with d4–d5, your pawn chain points at White's king: the knight leaves f6, then ...f5, ...f4 and ...g5, and the pawns run at the kingside.",
            "Against the systems without e4, ...Nbd7, ...Re8 and ...e5. When the d-pawns trade, the e-file opens and your rook is already on it.",
            "Against Qd2 and Bh6, ...c6 and ...b5 before you castle. Your queenside pawns get moving before White's kingside ones.",
        ],
        "traps": [
            "In the London after 1.d4 Nf6 2.Bf4 g6 3.e3 Bg7 4.Nf3 d6 5.Bd3 O-O 6.c3 Nbd7 7.Nbd2 Re8 8.Qc2 e5, eight club players in ten take 9.dxe5. After 9...dxe5 the pawn on e5 attacks the bishop on f4, and the greedy 10.Nxe5 loses a piece: 10...Nxe5 11.Bxe5 Rxe5. The bishop has to retreat, and you have the centre.",
            "Against the Jobava with 1.d4 Nf6 2.Bf4 g6 3.Nc3 Bg7 4.e4 d6, more than a quarter of club players push 5.e5. Do not take back: 5...Nh5 hits the bishop first, and after 6.Bd2 dxe5 7.dxe5 Bxe5 the pawn on e5 is yours. Eight club players in ten answer 5...dxe5 and hand the edge back to White.",
            "In the Pirc after 1.d4 Nf6 2.Nc3 g6 3.e4 d6 4.Nf3 Bg7 5.Bc4 O-O 6.O-O, the fork trick 6...Nxe4 7.Nxe4 d5 wins the piece back: the pawn forks the bishop on c4 and the knight on e4.",
        ],
        "who": "Play it if you want sharp games with chances for both sides, and one setup to learn instead of five. Fischer, Kasparov and Nakamura made it famous at the top, and Radjabov and Ding have played it all their lives. At club level it has another virtue: White players who reach for a big centre or an early attack often overreach, and the chapters show where.",
    },
    "lines": [
        {
            "name": "Classical, 9.Ne1: the Mar del Plata race",
            "slug": "classical",
            "note": "The main line of the King's Indian. White develops normally, castles and closes the centre with d4–d5. You answer with the knight to e7 and d7 and the f-pawn to f5, f4 and g5: White attacks your queenside, you attack White's king, and the faster attack wins. The same position comes from 4.e4 d6 5.Nf3 O-O 6.Be2 e5 7.O-O Nc6.",
            "moves": "d4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6 e4 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Be3 f5 f3 f4 Bf2 g5",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 16, "games": 19282, "white": 36, "draw": 43, "black": 21},
            "plan": {
                "structure": "mar-del-plata-locked-chain",
                "tier": "Structure",
                "point": "The centre is locked: White's pawns on c4, d5 and e4 against yours on d6, e5 and f4. Your pawns point at White's king and White's point at your queenside, so each side attacks on its own wing. White's break is c4–c5 against d6; yours is ...g4 against the pawn on f3. Nothing in the centre will change for a long time, so every move goes into one attack or the other.",
                "next": [
                    "...Ng6 and ...Nf6, then ...h5 and ...g4. The knights support the pawns, and ...g4 opens a file towards the king on g1.",
                    "...Rf7 and ...Bf8 if White's c5 break arrives. The rook covers the seventh rank and the bishop protects d6, and neither move stops your attack.",
                    "If White plays Nd3 and c5, do not take on c5 unless it wins a pawn outright. Spending moves on the queenside is exactly what White wants.",
                ],
                "endgame": "This is not a structure to swap queens in. Your pawn on f4 has cut off White's dark-squared bishop from the kingside, and your attack is the compensation for a queenside that White will open. In an ending, White's queenside play remains and your attack is gone.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian is your answer to it.",
                2: "The knight takes control of e4 and keeps your options open. Every chapter of this course starts with it.",
                3: "The Queen's Gambit pawn, the most common second move in club games, a little over a third of them.",
                4: "The fianchetto. The bishop goes to g7, from where it watches the long diagonal and the centre.",
                5: "The knight supports e4. Three club players in four choose it here.",
                6: "The bishop takes the long diagonal. It is aimed at d4 now and at the queenside later.",
                7: "The knight first. The more common 4.e4 d6 5.Nf3 O-O reaches the same position, and the next chapters start that way.",
                8: "...d6 stops e4–e5 from driving your knight away and prepares ...e5.",
                9: "White takes the centre with three pawns. You let it happen: they are targets as much as strengths.",
                10: "Castle first. Your king is safe before anything in the centre opens.",
                11: "The Classical Variation. White develops quietly and castles next. This is the most common sixth move in club games, ahead of 6.Bd3, which has its own chapter.",
                12: "The break. You hit d4 with a pawn and claim your share of the centre.",
                13: "White castles and keeps the tension. Club players also close the centre at once with 7.d5, or trade queens with 7.dxe5; the deviation panel covers both.",
                14: "Develop and add a second attacker on d4. Now White has to decide what to do with the centre.",
                15: "Eight club players in ten close the centre here. The knight on c6 is attacked and the position locks.",
                16: "To e7, the square the Mar del Plata is built on. From there the knight can go to g6 or f5 to join the kingside attack.",
                17: "The knight heads for d3, where it supports c4–c5. Club players also play 9.b4 here about as often; the deviation panel shows the answer.",
                18: "The knight leaves f6 so the f-pawn can move. It also covers c5 against White's break.",
                19: "White's bishop eyes your queenside. About half of club players choose it here.",
                20: "The break that defines the opening. The pawn attacks e4 and opens the f-file for your rook.",
                21: "White props up e4 with a pawn, the only move masters play here.",
                22: "The pawn goes past e4 to f4. It locks the centre, shuts White's bishop on e3 out of the kingside, and prepares ...g5.",
                23: "The bishop retreats. It will defend the kingside from f2 and g1.",
                24: "The second pawn joins the storm. ...g4 is the next target, and the plan card says how to get there.",
            },
        },
        {
            "name": "London System: ...Re8 and ...e5",
            "slug": "london",
            "note": "The London is the club's second most popular answer to 1...Nf6. White builds a solid triangle with Bf4, e3 and c3 and waits. You castle, put the knight on d7 and the rook on e8, and break with ...e5. When White takes on e5, the pawn that recaptures hits the bishop on f4, and the obvious Nxe5 loses a piece.",
            "moves": "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 Bd3 O-O c3 Nbd7 Nbd2 Re8 Qc2 e5 dxe5 dxe5 Bg5 Nc5",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 7, "games": 4689, "white": 31, "draw": 41, "black": 28},
            "plan": {
                "tier": "Structure",
                "point": "Material is level, but the pieces are not. Your knight on c5 hits the bishop on d3, your pawn on e5 takes d4 and f4 from White's pieces, and the rook on e8 stands behind the pawn. White's bishop on g5 pins the knight to your queen, but it has run out of good squares: after ...h6 it has to take on f6 or retreat. The engine rates the position about a pawn better for you.",
                "next": [
                    "If 11.Bc4, the club's most common move, push 11...e4. The pawn hits the knight on f3, the only defender of the bishop on g5, so White has to give up the bishop with 12.Bxf6.",
                    "If 11.Be2, 11...Bf5 hits the queen on c2, and after 12.Bxf6 Bxc2 13.Bxd8 Raxd8 the queens are off and the engine rates you more than a pawn better.",
                    "Against anything slower, ...h6 and ...Qe7, then ...Nxd3 to take the bishop pair.",
                ],
                "endgame": "You keep the pawn on e5 while White's stand on c3 and e3, so you have more space for the ending. Take the bishop on d3 with the knight when you can, and the two bishops are yours for the ending.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian setup answers it.",
                2: "The knight takes control of e4 and keeps your options open.",
                3: "The London bishop, in one club game in five after 1...Nf6.",
                4: "The fianchetto, the same as against everything else.",
                5: "Half of club players follow with e3, the London setup.",
                6: "The bishop takes the long diagonal.",
                7: "The knight, the most common move here.",
                8: "...d6 prepares ...e5, the break that bothers the London most.",
                9: "Three club players in ten put the bishop on d3 here.",
                10: "Castle. Your king is safe before anything opens.",
                11: "c3, the most common move here, about three club games in ten. The pawn holds d4.",
                12: "The knight goes to d7 to support ...e5. It is also the club's favourite move here.",
                13: "Half of club players develop the knight to d2.",
                14: "The rook to e8 before the break. When the d-pawns come off, it is already on the open file.",
                15: "The queen joins the b1–h7 diagonal, the most common move here.",
                16: "The break. The pawn hits d4, and if it ever goes to e4 it forks the bishop on d3 and the knight on f3.",
                17: "Eight club players in ten take on e5.",
                18: "Recapture with the pawn, and now it attacks the bishop on f4. White cannot take on e5 again: the pawn has two defenders, the knight on d7 and the rook on e8, against two attackers, and 10.Nxe5 Nxe5 11.Bxe5 Rxe5 loses a piece.",
                19: "The bishop has to move, and two club players in three put it on g5.",
                20: "The knight jumps to c5 and hits the bishop on d3. The engine rates it well ahead of the natural 10...h6, because it gains a tempo and keeps ...e4 in the air. The plan card shows what comes next.",
            },
        },
        {
            "name": "Classical, 6.Bd3: the closed centre with ...a5",
            "slug": "classical-bd3",
            "note": "White puts the bishop on d3 instead of e2, a quarter of club games at this point. Break with ...e5 as always, and when White closes the centre with d4–d5, put a pawn on a5 and a knight on c5. The pawn on a5 stops b2–b4, so nothing can drive the knight away.",
            "moves": "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Bd3 e5 d5 a5 O-O Na6 a3 Nc5 Bc2 Bd7",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 11, "games": 217, "white": 41, "draw": 32, "black": 27},
            "plan": {
                "tier": "Structure",
                "point": "The centre is locked: White's pawns on c4, d5 and e4 against yours on d6 and e5. Your knight on c5 is the best piece on the board. It hits e4, and White can only drive it away with b2–b4, which your pawn on a5 makes expensive. The bishop on d7 is ready to support ...c6 and open the c-file.",
                "next": [
                    "...c6, and if White takes on c6, recapture with the bishop: the long diagonal and the c-file both open.",
                    "...Nh5 and ...f5 once White's pieces are busy on the queenside. The same kingside break as the Mar del Plata.",
                    "If White plays Be3 to trade the knight on c5, recapture with the d-pawn only if it opens the d-file for you; otherwise keep the knight and play ...Nh5.",
                ],
                "endgame": "A good knight on c5 against White's bishop on c2 is the ending you want: the bishop is blocked by its own pawns on c4, d5 and e4.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian is your answer to it.",
                2: "The knight takes control of e4 and keeps your options open.",
                3: "The Queen's Gambit pawn, the most common second move in club games.",
                4: "The fianchetto. The bishop goes to g7.",
                5: "The knight supports e4. Three club players in four choose it here.",
                6: "The bishop takes the long diagonal.",
                7: "White takes the centre at once, more than half of club players.",
                8: "...d6 stops e4–e5 and prepares ...e5.",
                9: "The knight, about a third of club games here.",
                10: "Castle first, as in every chapter.",
                11: "The bishop goes to d3, a quarter of club games here. It defends e4 but leaves d4 without the queen's support for a moment.",
                12: "...e5 anyway. The masters prefer 6...Bg4, and the engine rates the two moves almost the same. The course plays ...e5 because it is the same break as in the other chapters.",
                13: "Six club players in ten close the centre.",
                14: "...a5 before anything else. It stops b2–b4, so the knight that lands on c5 cannot be driven away by a pawn.",
                15: "White castles, a third of club games.",
                16: "The knight heads for c5 by way of a6.",
                17: "Half of club players prepare b4 with a3.",
                18: "The knight lands on c5 and hits the bishop on d3.",
                19: "The bishop steps back to c2 and keeps e4 defended. Two club players in three play it.",
                20: "Develop and connect the rooks. ...Bd7 prepares ...c6, and the knight on c5 is not going anywhere.",
            },
        },
        {
            "name": "Four Pawns Attack: ...c5, ...e6 and ...c4",
            "slug": "four-pawns",
            "note": "White pushes four pawns into the centre. Hit them from the side before they roll: 6...c5 and 7...e6 open the e-file, your rook goes to e8 against e4, and ...c4 and ...b5 start your queenside majority moving.",
            "moves": "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5 d5 e6 Bd3 exd5 cxd5 Re8 O-O c4 Bc2 b5",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 12, "games": 2466, "white": 40, "draw": 35, "black": 25},
            "plan": {
                "tier": "Structure",
                "point": "A Benoni structure with more pawns in play. White has pawns on d5, e4 and f4; you have pawns on c4, b5 and d6, and the e-file is open in front of your rook. White's centre is big but the pawn on e4 is under fire from the rook and the knight on f6, and your queenside pawns are already two squares up the board.",
                "next": [
                    "...b4, to drive the knight from c3. It is one of the two pieces defending e4.",
                    "...Na6 and ...Nc5. From c5 the knight hits e4 and d3.",
                    "If White pushes e4–e5, ...dxe5 and after fxe5 the knight goes to g4 and hits the pawn on e5.",
                ],
                "endgame": "Your queenside majority is the ending's trump: three pawns against two, already advanced. White's centre pawns are harder to support once the pieces come off.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian is your answer to it.",
                2: "The knight takes control of e4 and keeps your options open.",
                3: "The Queen's Gambit pawn, the most common second move in club games.",
                4: "The fianchetto. The bishop goes to g7.",
                5: "The knight supports e4. Three club players in four choose it here.",
                6: "The bishop takes the long diagonal.",
                7: "White takes the centre at once.",
                8: "...d6 stops e4–e5 for now.",
                9: "The Four Pawns Attack, in about one club game in six here. White wants e4–e5 and to push your pieces back.",
                10: "Castle anyway. ...c5 is coming, and the king should be safe before the centre opens.",
                11: "Two club players in three develop the knight.",
                12: "Hit the centre before White's pawns can roll. This is the masters' move and the engine's choice. Not 6...Nbd7, which nearly one club player in five plays here: it leaves White's centre alone, and the engine rates it about two thirds of a pawn worse.",
                13: "Three in four club players push past.",
                14: "...e6 opens the e-file. After ...exd5 the pawn on e4 stands alone in front of your rook.",
                15: "The bishop to d3, the most common move in club games here, a little ahead of 8.Be2.",
                16: "Take, and the e-file is open.",
                17: "Most club players take back with the c-pawn.",
                18: "The rook to the open file. It hits e4, which is defended by the bishop on d3 and the knight on c3.",
                19: "White castles, as nearly every club player does here.",
                20: "...c4 hits the bishop on d3. It has to move, and where it goes decides who controls e4.",
                21: "Eight in ten club players retreat to c2 and keep e4 defended. Taking on c4 drops the e-pawn.",
                22: "The b-pawn follows. ...b4 next drives the knight from c3, the piece that defends e4 alongside the bishop.",
            },
        },
        {
            "name": "Colle System: ...Nc6, ...e5 and the open d-file",
            "slug": "colle",
            "note": "White plays e3, Bd3, Nf3, castles and puts the knight on d2. It is solid and slow. You set up as always, put the knight on c6 and break with ...e5. When White trades on e5, the d-file opens, and the knight on d2 shuts White's queen off from the bishop on d3.",
            "moves": "d4 Nf6 e3 g6 Nf3 Bg7 Bd3 O-O O-O d6 Nbd2 Nc6 c3 e5 dxe5 Nxe5 Nxe5 dxe5",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 8, "games": 86, "white": 22, "draw": 29, "black": 49},
            "plan": {
                "tier": "Structure",
                "point": "Material is level and the centre has cleared. White has pawns on c3 and e3; you have one on e5, and the d-file is open with the queens still on it. Your queen on d8 attacks the bishop on d3, and White's queen cannot defend it, because the knight on d2 is in the way. White has to spend the next move on the bishop.",
                "next": [
                    "After 10.Bc2, the club's most common move, 10...Qe7 and ...Rd8 take the d-file.",
                    "...Be6 and ...Nd7–c5 later, to trade off White's bishop or reach d3.",
                    "If White pushes e3–e4, the knight goes to h5 and f4.",
                ],
                "endgame": "Your pawn on e5 against White's on e3 gives you more space, and your knights have c5 and the d3-square to aim at. White's bishop on c2 has no target, while yours on g7 eyes the queenside once the e-pawn moves.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian setup answers it.",
                2: "The knight takes control of e4 and keeps your options open.",
                3: "The Colle move, about one club game in fourteen.",
                4: "The fianchetto, the same as against everything else.",
                5: "The knight, the most common move here, about three club games in ten.",
                6: "The bishop takes the long diagonal.",
                7: "The Colle bishop on d3, more than a third of club players here. The same position comes from 2.Nf3 g6 3.e3 Bg7 4.Bd3.",
                8: "Castle. ...d6 can wait a move.",
                9: "White castles, four club players in ten.",
                10: "...d6 prepares ...e5.",
                11: "The knight to d2 supports e4. It is the most common move here, a little over a quarter of club games.",
                12: "The knight to c6, where it backs up ...e5 and hits d4. The engine rates it as good as the club's favourite 6...Nbd7.",
                13: "c3 keeps the d4-pawn solid, four in ten club players.",
                14: "The break, the same as in the London chapter.",
                15: "The most common reply, nearly four club games in ten.",
                16: "Take with the knight. It offers a trade and frees the d-pawn to recapture.",
                17: "White trades knights.",
                18: "The d-pawn recaptures, and the queen on d8 now looks straight at the bishop on d3. The plan card says what to do next.",
            },
        },
        {
            "name": "Sämisch Variation, 6...c5: hit the centre from the side",
            "slug": "samisch",
            "note": "White props up e4 with 5.f3 and gets ready for Qd2, Bh6 and a kingside attack. Strike before it starts. 6...c5 hits d4 at once, and after 7.d5 e6 the e-file opens and you get a Benoni structure with play on both wings.",
            "moves": "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5 d5 e6 Qd2 exd5 cxd5 a6 a4 Re8",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 12, "games": 3093, "white": 28, "draw": 48, "black": 24},
            "plan": {
                "tier": "Structure",
                "point": "A Benoni structure. White's pawns on d5, e4 and f3 against yours on c5 and d6, and the e-file open in front of your rook on e8. White has more space in the centre; you have a queenside pawn majority, three against two, and the long diagonal for the bishop on g7. The pawn on e4 is the one White has to keep defended, because your rook and knight both hit it.",
                "next": [
                    "...Nbd7 and ...Ne5. The d-pawn has passed e5, so only f3–f4 can drive the knight away, and that push loosens White's king and the pawn on e4.",
                    "...Nbd7 to clear b8, then the rook to b8 and ...b5, the queenside break. White's a4 slows it down, so the rook has to be behind the pawn first.",
                    "If White plays Bh6 to trade your bishop, let it happen with ...Bh8 or ...Bxh6. The king is safe enough, and your play is on the other wing.",
                ],
                "endgame": "Your queenside majority is the long-term asset: three pawns against two, with a passed pawn to be made by ...b5 and ...c4. White's majority is in the centre, where the pawns on d5 and e4 can be blockaded by a knight on e5.",
            },
            "notes": {
                5: "The knight supports e4. Three club players in four choose it here.",
                7: "White takes the centre with three pawns.",
                8: "...d6 stops e4–e5 and prepares the breaks.",
                9: "The Sämisch Variation. The f-pawn props up e4 and takes g4 away from your knight. White often castles long and attacks with g4 and h4 later.",
                10: "Castle anyway. Your counterplay will come fast enough that the king is safer on g8 than in the middle.",
                11: "Three in four club players develop the bishop here. It supports Qd2 and Bh6.",
                12: "The engine's move, and the masters' choice. The pawn hits d4 before White has time for Qd2 and castling, and if White takes on c5 the queens come off and you win the pawn back.",
                13: "White pushes past, as half of club players do. The c-pawn's break is over and the centre is closed for now.",
                14: "Open the e-file. After ...exd5 cxd5 the pawn on e4 stands in front of your rook.",
                15: "The most common move in club games, and the masters' too. The queen joins the bishop on the c1–h6 diagonal.",
                16: "Take now. Every move you wait gives White time for Nge2 and a solid centre.",
                17: "White takes back with the c-pawn and keeps a pawn majority in the centre.",
                18: "Prepare ...b5. The pawn on a6 makes sure White's knight cannot use b5.",
                19: "White stops ...b5 for now. The masters almost always play it.",
                20: "The rook goes to the open file and hits e4. The plan card says what to do next.",
            },
        },
        {
            "name": "Jobava and 150 Attack: ...c6 and ...b5 before you castle",
            "slug": "jobava-150",
            "note": "White develops the bishop to f4, the knight to c3 and pushes e4, then Qd2 and Bh6 to trade your bishop and castle long. If you castle at once, White's attack has a target. Keep the king in the middle, play ...c6 and ...b5, and your pawns reach White's king first.",
            "moves": "d4 Nf6 Bf4 g6 Nc3 Bg7 e4 d6 Qd2 c6 O-O-O b5 f3 Qa5 Kb1 b4",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 9, "games": 284, "white": 49, "draw": 31, "black": 20},
            "plan": {
                "tier": "Structure",
                "point": "Your king is still on e8, and nobody has attacked it. Your queen on a5 and the pawn on b4 are aimed at White's king on b1, and the knight on c3 has to move. White's attack needs Bh6, h4 and h5, and it is slower because it has no target yet: your king can still castle short when White's pawns are committed, or stay in the middle.",
                "next": [
                    "...c5 next, to open the c-file and the long diagonal for the bishop on g7.",
                    "...Nbd7 and ...Rb8, so the b-pawn has support for ...b3.",
                    "If White trades bishops with Bh6, recapture and castle only when it is safe. Your king is fine on e8 or f8 while the queens are on.",
                ],
                "endgame": "Your queenside pawns are further up the board, and White's are still at home. If the queens come off, your pawns on b4 and c5 are the ones that can make a passed pawn.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian setup answers it.",
                2: "The knight takes control of e4 and keeps your options open.",
                3: "The London bishop, the second most common move in club games after 2.c4.",
                4: "The fianchetto, the same as against everything else.",
                5: "The Jobava knight. About one club player in five chooses it here. White wants e4 next.",
                6: "The bishop takes the long diagonal. The engine prefers 3...d5 here by about half a pawn, because it stops e4 for good; the course plays 3...Bg7 so the setup stays the same, and the chapter shows how to meet e4, Qd2 and Bh6 with it.",
                7: "White takes the centre. Nearly half of club players push e4 here.",
                8: "...d6 stops e4–e5 for now and gets ready for ...c6.",
                9: "White lines up the queen and the bishop on the c1–h6 diagonal. Bh6 next would trade off your best defender. Almost half of club players choose it here.",
                10: "Not 5...O-O, which more than half of club players play: after 6.O-O-O and Bh6 you have castled into the attack. ...c6 keeps the king flexible and gets the queenside pawns ready for ...b5.",
                11: "White castles long, as more than half of club players do. Now both kings are on the board and the race starts.",
                12: "The b-pawn heads for b4, where it will hit the knight on c3, the main defender of White's king. Not 6...O-O, one club player in five: castling now walks into Bh6 and h4–h5, and the engine rates it about 0.7 of a pawn worse.",
                13: "The most common move here. White holds e4 and prepares g4 and h4.",
                14: "The queen joins the attack. From a5 she supports ...b4 and looks at a2.",
                15: "White's king steps off the c1–a3 diagonal before ...b4 arrives.",
                16: "The pawn hits the knight, and the knight has to leave c3. The plan card says what comes next.",
            },
        },
        {
            "name": "Pirc against 2.Nc3 and 3.e4: the fork trick",
            "slug": "pirc",
            "note": "When White answers 1...Nf6 with 2.Nc3 and 3.e4, the setup becomes a Pirc Defence. Against the club's favourite bishop move 5.Bc4, castle and then use the fork trick: ...Nxe4, and after Nxe4 the pawn on d5 forks bishop and knight. The piece comes back and the centre is gone.",
            "moves": "d4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bc4 O-O O-O Nxe4 Nxe4 d5 Bxd5 Qxd5",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 6, "games": 20606, "white": 38, "draw": 38, "black": 24},
            "plan": {
                "tier": "Structure",
                "point": "Material is level, and the trade has cleared the centre: White has a pawn on d4 and nothing beside it, and you have no centre pawns at all, only the two bishops and a queen in the middle of the board. The bishop on g7 already bites on d4, and the queen on d5 attacks the knight on e4.",
                "next": [
                    "After 9.Nc3, the queen moves again: ...Qa5 or ...Qd8, then ...Nc6 and ...Rd8 against d4.",
                    "After 9.Re1, the rook guards the knight. 9...Nc6 and ...Bf5 or ...Bg4, and d4 is the target.",
                    "...Bg4 or ...Bf5 develops the last minor piece and puts more pressure on d4.",
                ],
                "endgame": "Two bishops against bishop and knight in an open position. Trade into an ending when you like: the isolated pawn on d4 is White's weakness, and your bishops are the better pieces.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian setup answers it.",
                2: "The knight takes control of e4 and keeps your options open.",
                3: "The Jobava knight: White plays Nc3 at once, one club game in ten.",
                4: "The fianchetto. The engine prefers 2...d5 by about half a pawn; the course plays 2...g6 so you have one setup against everything, and after 3.e4 d6 you are in the Pirc, a sound defence that masters have played for seventy years.",
                5: "More than half of club players take the centre with e4.",
                6: "...d6 makes it a Pirc. The pawn stops e4–e5 for now, and the bishop is coming to g7. Not 3...Bg7, which a third of club players choose: 4.e5 drives the knight back to g8, and the engine rates it about 0.8 of a pawn worse.",
                7: "The knight, about three club games in ten.",
                8: "The bishop takes the long diagonal.",
                9: "The bishop to c4, the most common move here, one club game in five. It aims at f7.",
                10: "Castle. The bishop on c4 is about to become a target.",
                11: "White castles, more than half of club players. Now the fork trick works.",
                12: "The fork trick. The knight takes e4, and after 7.Nxe4 d5 the pawn forks the bishop on c4 and the knight on e4, so the piece comes back.",
                13: "Three in four club players take back.",
                14: "The fork. Both of White's pieces are attacked.",
                15: "More than half of club players take on d5 with the bishop. The masters prefer 8.Bd3 dxe4 9.Bxe4, and the deviation panel covers it.",
                16: "And the queen recaptures, hitting the knight on e4. You have the two bishops, and White has nothing in the centre but the pawn on d4.",
            },
        },
        {
            "name": "Fianchetto Variation: ...Nbd7 and ...e5",
            "slug": "fianchetto",
            "note": "White fianchettoes too and castles before choosing a centre. Mirror it: castle, ...d6, ...Nbd7 and ...e5. When White takes on e5, the d-file opens and you get the bishop pair after the pin on f6 is resolved.",
            "moves": "d4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O O-O d6 c4 Nbd7 Nc3 e5 dxe5 dxe5 Bg5 h6 Bxf6 Qxf6",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 12, "games": 6999, "white": 39, "draw": 38, "black": 23},
            "plan": {
                "tier": "Structure",
                "point": "Material is level and you have the two bishops. The d-file is open, and your pawn on e5 holds d4 and f4. White's knights want the hole on d5, which is the one weak square in your camp; ...c6 takes it away.",
                "next": [
                    "...c6, to take d5 away from White's knights. If 11.Nd5 comes first, the queen goes back to d8 and ...c6 drives the knight away.",
                    "...Nc5 and ...Be6, then ...Rd8 to take the open file.",
                    "Keep the queens on for now: your bishops are worth more with more pieces on the board.",
                ],
                "endgame": "The bishop pair favours you in an open ending. White's bishop on g2 is White's best piece. Trade it with ...Bh3 only when the ending is about the dark squares.",
            },
            "notes": {
                1: "The queen's pawn. The King's Indian setup answers it.",
                2: "The knight takes control of e4 and keeps your options open.",
                3: "The knight first, in one club game in six.",
                4: "The fianchetto, the same as against everything else.",
                5: "White fianchettoes too, about one club game in ten here.",
                6: "The bishop takes the long diagonal.",
                7: "Nearly every club player puts the bishop on g2.",
                8: "Castle. Against the quiet fianchetto there is no hurry for ...d6.",
                9: "White castles too.",
                10: "...d6, the King's Indian pawn. ...e5 is next.",
                11: "White plays c4, the most common move here, four club players in ten. The same position comes from 2.c4 g6 3.Nf3 Bg7 4.g3 O-O 5.Bg2 d6 6.O-O.",
                12: "The knight goes to d7, where it supports ...e5. It is the club's favourite move here, and the masters play it about as often as 6...Nc6.",
                13: "White develops the knight, three club players in four.",
                14: "The break. The knight on d7 and the bishop on g7 both support it.",
                15: "Four in ten club players take at once.",
                16: "Recapture with the pawn. The d-file is open, and your pawn on e5 holds d4 and f4.",
                17: "The pin, a third of club games here.",
                18: "Ask the bishop at once. It has to take on f6 or retreat.",
                19: "Half of club players take.",
                20: "With the queen. Not 10...Nxf6, because the knight on d7 was the only defender of e5 and 11.Nxe5 takes the pawn. The queen on f6 guards e5, and the bishop pair is yours.",
            },
        },
    ],
    "deep": {
        "name": "Deep dive: the Mar del Plata race",
        "slug": "classical-deep",
        "note": "The first chapter carried on, the way the engine plays it against the club's favourite 13.Nd3. White breaks with c4–c5; you bring the knights to f6 and g6, defend the seventh rank with the rook and push ...g4.",
        "moves": "d4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6 e4 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Be3 f5 f3 f4 Bf2 g5 Nd3 Nf6 c5 Ng6 Rc1 Rf7 Nb5 a6 Na3 g4",
        "tier": "Plans",
        "drill": True,
        "plan": {
            "structure": "mar-del-plata-locked-chain",
            "tier": "Plans",
            "point": "Both breaks have arrived. White's pawn on c5 presses on d6, and your pawn on g4 presses on f3. The rook on f7 covers your seventh rank, so White's queenside play has no entry square yet, while your pawns are one move from opening lines against White's king.",
            "next": [
                "...gxf3 when it opens the g-file, then ...Ng4 or ...Nh4 to bring a knight to the king.",
                "...h5 to support the pawn on g4.",
                "If White takes on d6, recapture with the c-pawn and keep the rook on f7: it guards c7 and d7.",
            ],
            "endgame": "There is no ending to aim for here. The race decides the game, and the side whose attack lands first wins it.",
        },
        "notes": {
            25: "The club's most common move here. The knight on d3 supports c4–c5.",
            26: "The knight comes back to f6, where it watches e4 and g4 and is ready for ...Ng6.",
            27: "White's break. The pawn hits d6.",
            28: "The other knight goes to g6, where it supports ...h5 and ...g4 and can jump to h4.",
            29: "The rook comes to the c-file, behind the break.",
            30: "The rook to f7 defends the seventh rank. White wants Nb5 and Nc7 or a rook on c7, and the rook on f7 covers both.",
            31: "The knight jumps to b5, aiming at c7 and a7.",
            32: "Drive it away before it lands on c7.",
            33: "The knight goes back to a3, from where it can reach c4.",
            34: "The second pawn reaches g4 and hits f3. The kingside files are about to open.",
        },
    },
    # A Black repertoire: most sets answer a WHITE move (what the opponent might play instead,
    # and what to do about it).
    "branches": {

        # ── White's second move ────────────────────────────────────────────
        "d4 Nf6": [
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "name": "Trompowsky Attack",
             "why": "White attacks the knight and threatens to take on f6. Keep the setup: 2...g6, and half of club players then take, 3.Bxf6 exf6. You get the bishop pair for the doubled pawn, and the pawn on f6 is no weakness: it supports ...f5 later. Develop with ...Bg7, ...O-O and ...d6.",
             "line": "g6 Bxf6 exf6 e3 Bg7"},
        ],

        # ── White's third move after 2.c4 g6 ───────────────────────────────
        "d4 Nf6 c4 g6": [
            {"san": "Nf3", "severity": "playable", "tier": "Foundation",
             "why": "The knight first. After 3...Bg7, 4.Nc3 d6 is the Classical chapter's position, and 4.g3 O-O 5.Bg2 d6 6.O-O is the Fianchetto chapter's.",
             "line": "Bg7 g3 O-O Bg2 d6",
             "see": "kid#fianchetto"},
        ],

        # ── White's fourth move after 3.Nc3 Bg7 ────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7": [
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "why": "The bishop comes out before White decides on e4. Ask it at once with 4...h6. Nearly six club players in ten answer 5.Bh4, and 5...c5 hits d4 before e4 arrives; the engine rates it level.",
             "line": "h6 Bh4 c5"},
        ],

        # ── White's fifth move after 4.e4 d6 ───────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6": [
            {"san": "Be2", "severity": "playable", "tier": "Structure",
             "name": "Averbakh Variation (after 6.Bg5)",
             "why": "Castle. After 6.Nf3 e5 you are back in the Classical chapter. After 6.Bg5, the Averbakh, play 6...c5: the pawn hits d4, and 7.d5 e6 gives you the Benoni structure of the Sämisch chapter. Against 6.h4, ...c5 again.",
             "line": "O-O Nf3 e5 O-O Nc6",
             "see": "kid#classical"},
            {"san": "Bd3", "severity": "playable", "tier": "Structure",
             "why": "The bishop goes to d3 before the knight. Castle, and against 6.Nge2, half of club games, 6...Nc6 7.O-O e5 hits d4 twice.",
             "line": "O-O Nge2 Nc6 O-O e5"},
        ],

        # ── White's sixth move after 5.Nf3 O-O ─────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O": [
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "why": "The bishop comes out before White has castled. Ask it with 6...h6: after 7.Bh4 g5 8.Bg3 Nh5 the bishop on g3 is about to come off.",
             "line": "h6 Bh4 g5 Bg3 Nh5"},
            {"san": "e5", "severity": "inaccuracy", "tier": "Plans",
             "why": "Too early. 6...dxe5 7.Nxe5 c5 hits d4 at once, and White's centre is gone with the king still on e1.",
             "line": "dxe5 Nxe5 c5"},
        ],

        # ── White's seventh move after 6.Be2 e5 ────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5": [
            {"san": "d5", "severity": "playable", "tier": "Foundation",
             "name": "Petrosian Variation",
             "why": "Four in ten club players close the centre at once. Play 7...a5, then ...Na6 and ...Nc5, the plan of the 6.Bd3 chapter: the pawn on a5 keeps b4 away from the knight.",
             "line": "a5 O-O Na6",
             "see": "kid#classical-bd3"},
            {"san": "dxe5", "severity": "playable", "tier": "Foundation",
             "name": "Exchange Variation",
             "why": "White trades the centre and the queens, one club game in five. After 7...dxe5 8.Qxd8 Rxd8 9.Bg5 Re8 10.Nd5 Nxd5 11.cxd5 c6 the ending is level, and the masters draw more than half of these games.",
             "line": "dxe5 Qxd8 Rxd8 Bg5 Re8 Nd5 Nxd5 cxd5 c6"},
            {"san": "Be3", "severity": "playable", "tier": "Structure",
             "name": "Gligorić System",
             "why": "The bishop keeps the tension in the centre. Take now with 7...exd4 8.Nxd4 Re8: the rook and the knight on f6 both hit e4, and ...c6 and ...d5 come next.",
             "line": "exd4 Nxd4 Re8 f3 c6"},
        ],

        # ── White's eighth move after 7.O-O Nc6 ────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6": [
            {"san": "dxe5", "severity": "playable", "tier": "Structure",
             "why": "One club player in eleven trades. After 8...dxe5 9.Qxd8 the knight takes back, and the ending is level. Your knight comes to e6 and the bishop to g4.",
             "line": "dxe5 Qxd8 Nxd8"},
        ],

        # ── White's ninth move after 8.d5 Ne7 ──────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7": [
            {"san": "b4", "severity": "playable", "tier": "Structure",
             "name": "Bayonet Attack",
             "why": "The masters' main line and a quarter of club games. White skips the knight manoeuvre and attacks the queenside at once. 9...Nh5 heads for f4 and frees the f-pawn: after 10.Re1 f5 the race is on.",
             "line": "Nh5 Re1 f5"},
            {"san": "Nd2", "severity": "playable", "tier": "Structure",
             "why": "The knight heads for c4 or b3 to support c4–c5. 9...a5 slows the b-pawn, and after 10.a3 Nd7 11.Rb1 f5 your break comes first.",
             "line": "a5 a3 Nd7 Rb1 f5"},
        ],

        # ── White's tenth move after 9.Ne1 Nd7 ─────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7": [
            {"san": "Nd3", "severity": "playable", "tier": "Structure",
             "why": "A quarter of club games. The same break: 10...f5 11.f3 f4, and ...g5 follows exactly as in the chapter.",
             "line": "f5 f3 f4 Bd2 g5"},
            {"san": "f3", "severity": "playable", "tier": "Structure",
             "why": "White props up e4 first. 10...f5 11.Be3 f4 12.Bf2 g5 is the chapter's position by another move order.",
             "line": "f5 Be3 f4 Bf2 g5",
             "see": "kid#classical"},
        ],

        # ── White's fifth move after 4.Nf3 d6 ──────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6": [
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "why": "A quarter of club games: the bishop before e4. Castle, and after 6.e3 Nbd7 7.Bd3 e5 the break comes just as against the London.",
             "line": "O-O e3 Nbd7 Bd3 e5"},
            {"san": "e3", "severity": "playable", "tier": "Structure",
             "why": "Quiet, and it shuts in White's own bishop. Castle, and after 6.Bd3 e5 7.d5 Nh5 the knight heads for f4 and the f-pawn is free.",
             "line": "O-O Bd3 e5 d5 Nh5"},
        ],

        # ── the Sämisch: White's sixth move ────────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O": [
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "why": "The bishop goes to g5 instead of e3. The same answer works: 6...c5 7.d5 e6 8.Qd2 exd5, and you have the Benoni structure of the chapter.",
             "line": "c5 d5 e6 Qd2 exd5"},
        ],

        # ── the Sämisch: White's seventh move ──────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5": [
            {"san": "Nge2", "severity": "playable", "tier": "Structure",
             "why": "A quarter of club games. White keeps d4 defended. 7...Nc6 adds a third attacker, and after 8.Qd2 Qa5 the queen pins the knight on c3.",
             "line": "Nc6 Qd2 Qa5 d5 Ne5"},
            {"san": "dxc5", "severity": "playable", "tier": "Structure",
             "why": "One club player in six takes the pawn. Take back, trade queens and win it back: 7...dxc5 8.Qxd8 Rxd8 9.Bxc5 Nc6. You are ahead in development, and the pawn on c4 is loose.",
             "line": "dxc5 Qxd8 Rxd8 Bxc5 Nc6"},
        ],

        # ── the Sämisch: White's eighth move after 7.d5 e6 ─────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5 d5 e6": [
            {"san": "Bd3", "severity": "inaccuracy", "tier": "Structure",
             "why": "Three club players in ten. 8...exd5 9.cxd5 Nbd7 heads for e5, where the knight hits the bishop on d3. If White takes back on d5 with the e-pawn instead, 9...Re8 takes the open e-file, and the engine rates you clearly better.",
             "line": "exd5 cxd5 Nbd7 Nge2 a6"},
            {"san": "Nge2", "severity": "playable", "tier": "Structure",
             "why": "The knight first. 8...exd5 9.cxd5 Nbd7, and the knight is bound for e5.",
             "line": "exd5 cxd5 Nbd7"},
        ],

        # ── the Sämisch: White's tenth move after 9...a6 ───────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5 d5 e6 Qd2 exd5 cxd5 a6": [
            {"san": "Bd3", "severity": "playable", "tier": "Structure",
             "why": "White lets ...b5 happen. Play it at once: 10...b5 11.Nge2 Nbd7, and your queenside majority is moving.",
             "line": "b5 Nge2 Nbd7"},
        ],

        # ── the Four Pawns: White's sixth move ─────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O": [
            {"san": "e5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "One club player in five pushes at once, and it overreaches. Take: 6...dxe5 7.fxe5 Nfd7, and the pawn on e5 is attacked by the knight and the bishop. After 8.Nf3 c5 9.d5 Nxe5 it falls.",
             "line": "dxe5 fxe5 Nfd7 Nf3 c5 d5 Nxe5"},
        ],

        # ── the Four Pawns: White's seventh move ───────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5": [
            {"san": "e5", "severity": "playable", "tier": "Structure",
             "why": "One club player in eight pushes instead of 7.d5. 7...Nfd7 hits e5 at once, and after 8.d5 dxe5 White's centre is broken.",
             "line": "Nfd7 d5 dxe5"},
        ],

        # ── the Four Pawns: White's eighth move after 7.d5 e6 ──────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5 d5 e6": [
            {"san": "Be2", "severity": "playable", "tier": "Structure",
             "why": "A third of club games. 8...exd5 9.cxd5 Re8, and the rook hits e4 as in the chapter. If White takes back with the e-pawn, 9...Bf5 develops and the e-file is yours.",
             "line": "exd5 cxd5 Re8"},
        ],

        # ── the Four Pawns: White's tenth move after 9...Re8 ───────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5 d5 e6 Bd3 exd5 cxd5 Re8": [
            {"san": "e5", "severity": "inaccuracy", "tier": "Plans",
             "why": "White pushes before castling. 10...dxe5 11.fxe5 Nxd5 wins a pawn: after 12.Nxd5 the queen takes back on the open d-file.",
             "line": "dxe5 fxe5 Nxd5"},
            {"san": "h3", "severity": "inaccuracy", "tier": "Plans",
             "why": "Too slow. 10...c4 hits the bishop, and after 11.Bxc4 Nxe4 the e-pawn falls with the king still in the middle.",
             "line": "c4 Bxc4 Nxe4"},
            {"san": "Nd2", "severity": "inaccuracy", "tier": "Plans",
             "why": "The knight leaves the defence of e4 for a moment. 10...Na6 heads for b4, and after 11.Bxa6 bxa6 the open b-file and the bishop pair are yours.",
             "line": "Na6 Bxa6 bxa6"},
        ],

        # ── the Four Pawns: White's eleventh move after 10...c4 ────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5 d5 e6 Bd3 exd5 cxd5 Re8 O-O c4": [
            {"san": "Bxc4", "severity": "inaccuracy", "tier": "Plans",
             "why": "One club player in seven takes the pawn, and it leaves e4 with too few defenders. 11...Nxe4 12.Nxe4 Rxe4, and the pawn is back with the centre gone.",
             "line": "Nxe4 Nxe4 Rxe4"},
            {"san": "Be2", "severity": "inaccuracy", "tier": "Plans",
             "why": "The bishop leaves the e4-pawn's defence. 11...Nxe4 12.Nxe4 Rxe4 wins a clean pawn.",
             "line": "Nxe4 Nxe4 Rxe4"},
        ],

        # ── 6.Bd3 chapter: White's seventh move ────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Bd3 e5": [
            {"san": "dxe5", "severity": "playable", "tier": "Structure",
             "why": "One club player in five trades. 7...dxe5 8.O-O Bg4 pins the knight on f3, and ...Nc6 and ...Nd4 follow.",
             "line": "dxe5 O-O Bg4"},
        ],

        # ── 6.Bd3 chapter: White's eighth move after 7.d5 a5 ───────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Bd3 e5 d5 a5": [
            {"san": "a4", "severity": "inaccuracy", "tier": "Plans",
             "why": "Nearly one club player in five. It fixes your a-pawn but gives up b4 for good: 8...Na6 and the knight reaches b4 or c5 whenever it likes.",
             "line": "Na6 Ra3 Nd7 O-O Ndc5"},
        ],

        # ── 6.Bd3 chapter: White's ninth move ──────────────────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Bd3 e5 d5 a5 O-O Na6": [
            {"san": "Be3", "severity": "playable", "tier": "Structure",
             "why": "The bishop covers c5. 9...Ng4 hits it, and after 10.Bd2 f5 the kingside break comes with gain of time.",
             "line": "Ng4 Bd2 f5"},
        ],

        # ── 6.Bd3 chapter: White's tenth move after 9...Nc5 ────────────────
        "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Bd3 e5 d5 a5 O-O Na6 a3 Nc5": [
            {"san": "Be2", "severity": "blunder", "tier": "Foundation",
             "why": "The bishop leaves e4 with one defender against two attackers. 10...Nfxe4 11.Nxe4 Nxe4 wins a pawn and the centre.",
             "line": "Nfxe4 Nxe4 Nxe4"},
            {"san": "b4", "severity": "blunder", "tier": "Foundation",
             "why": "White forgets your a-pawn. 10...axb4 11.axb4 Rxa1, and after 12.bxc5 dxc5 you are the exchange up.",
             "line": "axb4 axb4 Rxa1 bxc5 dxc5"},
            {"san": "Be3", "severity": "inaccuracy", "tier": "Structure",
             "why": "One club player in eight. Take the bishop: 10...Nxd3 11.Qxd3 Ng4 hits the bishop on e3 again.",
             "line": "Nxd3 Qxd3 Ng4"},
        ],

        # ── London: White's third move ─────────────────────────────────────
        "d4 Nf6 Bf4 g6": [
            {"san": "Nf3", "severity": "playable", "tier": "Foundation",
             "why": "One club player in five. 3...Bg7 4.e3 d6 is the chapter by another move order.",
             "line": "Bg7 e3 d6",
             "see": "kid#london"},
        ],

        # ── London: White's fourth move after 3.e3 Bg7 ─────────────────────
        "d4 Nf6 Bf4 g6 e3 Bg7": [
            {"san": "Bd3", "severity": "playable", "tier": "Foundation",
             "why": "One club player in six. 4...d6 5.Nf3 O-O is the chapter's position by another order.",
             "line": "d6 Nf3 O-O",
             "see": "kid#london"},
        ],

        # ── London: White's fifth move after 4.Nf3 d6 ──────────────────────
        "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6": [
            {"san": "c3", "severity": "playable", "tier": "Structure",
             "why": "One club player in seven. Castle, and after 6.Bd3 Nbd7 you are in the chapter.",
             "line": "O-O Bd3 Nbd7",
             "see": "kid#london"},
            {"san": "Be2", "severity": "playable", "tier": "Structure",
             "why": "The quieter bishop. Castle, and after 6.h3 c5 7.c3 Qb6 the queen hits b2 and d4 together. The London course reaches the same position from White's chair.",
             "line": "O-O h3 c5 c3 Qb6",
             "see": "london#kings-indian-setup"},
        ],

        # ── London: White's sixth move after 5.Bd3 O-O ─────────────────────
        "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 Bd3 O-O": [
            {"san": "Nbd2", "severity": "playable", "tier": "Structure",
             "why": "More than a quarter of club games. The same plan: 6...Nbd7 7.h3 Re8 8.Bh2 e5.",
             "line": "Nbd7 h3 Re8 Bh2 e5"},
            {"san": "O-O", "severity": "playable", "tier": "Structure",
             "why": "Nearly a quarter of club games. 6...Nbd7 7.Nc3 Re8, and ...e5 comes next.",
             "line": "Nbd7 Nc3 Re8"},
        ],

        # ── London: White's eighth move after 7...Re8 ──────────────────────
        "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 Bd3 O-O c3 Nbd7 Nbd2 Re8": [
            {"san": "O-O", "severity": "playable", "tier": "Foundation",
             "why": "A quarter of club games. 8...e5, and again eight in ten club players take, 9.dxe5 dxe5. Now 10.Nxe5 loses a piece to 10...Nxe5 11.Bxe5 Rxe5, and the retreat 10.Bg3 runs into 10...e4, forking the bishop on d3 and the knight on f3.",
             "line": "e5 dxe5 dxe5"},
        ],

        # ── London: White's ninth move after 8...e5 ────────────────────────
        "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 Bd3 O-O c3 Nbd7 Nbd2 Re8 Qc2 e5": [
            {"san": "Bg3", "severity": "playable", "tier": "Structure",
             "why": "The bishop steps out of the pawn's way first. 9...Qe7 10.Bh4 h6, and ...g5 or ...e4 is coming.",
             "line": "Qe7 Bh4 h6"},
        ],

        # ── London: White's tenth move after 9...dxe5 ──────────────────────
        "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 Bd3 O-O c3 Nbd7 Nbd2 Re8 Qc2 e5 dxe5 dxe5": [
            {"san": "Nxe5", "severity": "blunder", "tier": "Foundation",
             "why": "One club player in twelve grabs the pawn. 10...Nxe5 11.Bxe5 Rxe5, and White has lost a piece: the pawn on e5 was defended twice.",
             "line": "Nxe5 Bxe5 Rxe5"},
            {"san": "Bxe5", "severity": "blunder", "tier": "Foundation",
             "why": "The same miscount with the other piece. 10...Nxe5 11.Nxe5 Rxe5, and a piece is gone.",
             "line": "Nxe5 Nxe5 Rxe5"},
            {"san": "Bg3", "severity": "playable", "tier": "Structure",
             "why": "A quarter of club games. 10...Nc5 hits the bishop on d3, and after 11.Be2 Bf5 the queen on c2 is attacked too.",
             "line": "Nc5 Be2 Bf5"},
        ],

        # ── Jobava: White's fourth move after 3.Nc3 Bg7 ────────────────────
        "d4 Nf6 Bf4 g6 Nc3 Bg7": [
            {"san": "Qd2", "severity": "inaccuracy", "tier": "Structure",
             "why": "The queen before e4. Here the setup changes for one move: 4...d5 stops e4, and after 5.Bh6 O-O the bishop trade costs you nothing. Against 4...d6 5.e4, White gets the big centre and the attack together.",
             "line": "d5 Bh6 O-O"},
            {"san": "Nb5", "severity": "inaccuracy", "tier": "Structure",
             "why": "One club player in ten jumps at c7. 4...d6 blocks the bishop's road to c7, and after 5.e3 a6 the knight has to go back.",
             "line": "d6 e3 a6"},
        ],

        # ── Jobava: White's fifth move after 4.e4 d6 ───────────────────────
        "d4 Nf6 Bf4 g6 Nc3 Bg7 e4 d6": [
            {"san": "e5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "More than a quarter of club players push. Do not take back: eight in ten club players play 5...dxe5 and hand White the edge. 5...Nh5! hits the bishop, and after 6.Bg3 Nxg3 7.hxg3 dxe5 8.dxe5 Qxd1+ 9.Rxd1 Bxe5 the pawn on e5 is yours.",
             "line": "Nh5 Bg3 Nxg3 hxg3 dxe5 dxe5 Qxd1+ Rxd1 Bxe5"},
            {"san": "Nf3", "severity": "playable", "tier": "Structure",
             "why": "The knight before the queen. Castle, and after 6.Qd2 c5 the pawn hits d4 before White can castle long.",
             "line": "O-O Qd2 c5"},
            {"san": "f3", "severity": "playable", "tier": "Structure",
             "why": "White props up e4. 5...c6 and ...b5, the same plan as in the chapter: after 6.Qd2 Nbd7 7.Bh6 Bxh6 8.Qxh6 the queen is offside.",
             "line": "c6 Qd2 Nbd7 Bh6 Bxh6"},
            {"san": "Bc4", "severity": "inaccuracy", "tier": "Structure",
             "why": "The bishop eyes f7. Castle, and after 6.Nf3 the fork trick works: 6...Nxe4 7.Nxe4 d5, as in the Pirc chapter.",
             "line": "O-O Nf3 Nxe4 Nxe4 d5",
             "see": "kid#pirc"},
        ],

        # ── Jobava: your own fifth move ────────────────────────────────────
        "d4 Nf6 Bf4 g6 Nc3 Bg7 e4 d6 Qd2": [
            {"san": "O-O", "severity": "playable", "tier": "Foundation",
             "why": "Playable, and more than half of club players castle here, but the course plays 5...c6 because it keeps the king out of the attack. After 6.O-O-O White plays Bh6 and h4–h5 against a king that is already on g8. The Jobava course plays this from White's chair.",
             "line": "O-O-O c6",
             "see": "jobava#kings-indian"},
        ],

        # ── Jobava: White's sixth move after 5.Qd2 c6 ──────────────────────
        "d4 Nf6 Bf4 g6 Nc3 Bg7 e4 d6 Qd2 c6": [
            {"san": "Bh6", "severity": "playable", "tier": "Structure",
             "why": "One club player in six trades bishops at once. Take, and with your king still on e8 the queen on h6 has nothing to hit: 6...Bxh6 7.Qxh6 e5 8.O-O-O Qe7, and the queen covers f8 and the dark squares.",
             "line": "Bxh6 Qxh6 e5 O-O-O Qe7"},
        ],

        # ── Jobava: White's seventh move after 6.O-O-O b5 ──────────────────
        "d4 Nf6 Bf4 g6 Nc3 Bg7 e4 d6 Qd2 c6 O-O-O b5": [
            {"san": "Bh6", "severity": "playable", "tier": "Structure",
             "why": "One club player in five. 7...Bxh6 8.Qxh6 b4 hits the knight, and White's queen is far from the queenside.",
             "line": "Bxh6 Qxh6 b4"},
            {"san": "e5", "severity": "playable", "tier": "Structure",
             "why": "7...dxe5 8.dxe5 Qxd2+ 9.Rxd2 Nh5, and the knight hits the bishop. The ending is fine for you.",
             "line": "dxe5 dxe5 Qxd2+ Rxd2 Nh5"},
        ],

        # ── Pirc: White's third move after 2.Nc3 g6 ────────────────────────
        "d4 Nf6 Nc3 g6": [
            {"san": "Bf4", "severity": "playable", "tier": "Foundation",
             "why": "The Jobava London, nearly three club games in ten here. 3...Bg7 4.e4 d6 5.Qd2 c6 is the Jobava chapter.",
             "line": "Bg7 e4 d6 Qd2 c6",
             "see": "kid#jobava-150"},
            {"san": "Bg5", "severity": "inaccuracy", "tier": "Structure",
             "why": "The Veresov bishop. The engine says 3...d5 would now be level; the course keeps 3...Bg7 so the setup does not change, and against 4.e4 d6 you have a Pirc with White's bishop on g5.",
             "line": "Bg7 e4 d6"},
        ],

        # ── Pirc: White's fourth move after 3.e4 d6 ────────────────────────
        "d4 Nf6 Nc3 g6 e4 d6": [
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "why": "Nearly one club player in five. 4...Bg7 and castle; the bishop on g5 can be asked with ...h6 later.",
             "line": "Bg7 Nf3 O-O"},
            {"san": "f4", "severity": "playable", "tier": "Structure",
             "name": "Austrian Attack",
             "why": "The sharpest try, one club player in nine. 4...Bg7 5.Nf3 O-O 6.Bd3 Nc6, and the knight heads for b4 to trade the bishop on d3.",
             "line": "Bg7 Nf3 O-O Bd3 Nc6"},
            {"san": "Be3", "severity": "playable", "tier": "Structure",
             "name": "150 Attack",
             "why": "Be3, Qd2, Bh6 and castling long. 4...Bg7 5.Qd2 c6, the same plan as in the Jobava chapter: keep the king in the middle and play ...b5.",
             "line": "Bg7 Qd2 c6",
             "see": "kid#jobava-150"},
            {"san": "e5", "severity": "inaccuracy", "tier": "Structure",
             "why": "Too early. 4...dxe5 5.dxe5 Qxd1+ 6.Nxd1 Nd5, and the pawn on e5 is a target.",
             "line": "dxe5 dxe5 Qxd1+ Nxd1 Nd5"},
        ],

        # ── Pirc: White's fifth move after 4.Nf3 Bg7 ───────────────────────
        "d4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7": [
            {"san": "Bd3", "severity": "playable", "tier": "Structure",
             "why": "Nearly one club player in five. Castle, and after 6.O-O Bg4 the pin on the knight hits d4.",
             "line": "O-O O-O Bg4"},
            {"san": "e5", "severity": "inaccuracy", "tier": "Structure",
             "why": "More than one club player in ten. 5...dxe5 6.dxe5 Qxd1+ 7.Nxd1 Ng4, and the pawn on e5 is attacked twice.",
             "line": "dxe5 dxe5 Qxd1+ Nxd1 Ng4"},
            {"san": "Be2", "severity": "playable", "tier": "Structure",
             "name": "Classical Pirc",
             "why": "The masters' favourite. Castle, and after 6.O-O e5 7.dxe5 dxe5 the centre is level.",
             "line": "O-O O-O e5 dxe5 dxe5"},
        ],

        # ── Pirc: White's sixth move after 5.Bc4 O-O ───────────────────────
        "d4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bc4 O-O": [
            {"san": "Qe2", "severity": "playable", "tier": "Structure",
             "why": "The queen covers e4, so the fork trick fails: 6...Nxe4 7.Qxe4 and the knight is lost. Play 6...c6 instead. Club players mostly push 7.e5, and 7...dxe5 8.dxe5 Nd5 puts the knight in the centre, where it hits the knight on c3.",
             "line": "c6 e5 dxe5 dxe5 Nd5"},
            {"san": "e5", "severity": "playable", "tier": "Structure",
             "why": "6...dxe5 7.Nxe5 Nfd7, and the knight on e5 is challenged at once.",
             "line": "dxe5 Nxe5 Nfd7"},
        ],

        # ── Pirc: White's seventh move after 6...Nxe4 ──────────────────────
        "d4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bc4 O-O O-O Nxe4": [
            {"san": "Bxf7+", "severity": "playable", "tier": "Structure",
             "why": "One club player in five takes on f7 first. Take with the rook, 7...Rxf7 8.Nxe4, and play 8...h6: the bishop pair is yours, and the knight on e4 has no target.",
             "line": "Rxf7 Nxe4 h6"},
        ],

        # ── Pirc: White's eighth move after 7...d5 ─────────────────────────
        "d4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bc4 O-O O-O Nxe4 Nxe4 d5": [
            {"san": "Bd3", "severity": "playable", "tier": "Structure",
             "why": "The masters' move, more than a quarter of club games. 8...dxe4 9.Bxe4 Nd7, and ...c5 hits d4.",
             "line": "dxe4 Bxe4 Nd7"},
            {"san": "Bb3", "severity": "inaccuracy", "tier": "Structure",
             "why": "8...dxe4 takes the knight, and you come out a pawn up.",
             "line": "dxe4"},
        ],

        # ── Fianchetto: White's third move after 2.Nf3 g6 ─────────────────
        "d4 Nf6 Nf3 g6": [
            {"san": "Bg5", "severity": "playable", "tier": "Structure",
             "name": "Torre Attack",
             "why": "One club player in ten. 3...Bg7 4.e3 O-O, and after 5.Bd3 d6 or 5.Nbd2 d6 the plan is the London's: ...Nbd7 and ...e5.",
             "line": "Bg7 e3 O-O"},
            {"san": "Bf4", "severity": "playable", "tier": "Foundation",
             "why": "One club player in five. 3...Bg7 4.e3 d6 is the London chapter.",
             "line": "Bg7 e3 d6",
             "see": "kid#london"},
            {"san": "e3", "severity": "playable", "tier": "Foundation",
             "why": "One club player in five. 3...Bg7 4.Bd3 O-O is the Colle chapter.",
             "line": "Bg7 Bd3 O-O",
             "see": "kid#colle"},
            {"san": "c4", "severity": "playable", "tier": "Foundation",
             "why": "3...Bg7 4.Nc3 d6 is the Classical chapter.",
             "line": "Bg7 Nc3 d6",
             "see": "kid#classical"},
        ],

        # ── Fianchetto: White's sixth move after 5...d6 ────────────────────
        "d4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O O-O d6": [
            {"san": "c3", "severity": "playable", "tier": "Structure",
             "why": "One club player in seven. 6...Nbd7 7.Re1 e5, and the break comes as usual.",
             "line": "Nbd7 Re1 e5"},
            {"san": "b3", "severity": "playable", "tier": "Structure",
             "why": "One club player in eight. Break at once with 6...e5 7.dxe5 dxe5, before the bishop reaches b2 to hit your e-pawn.",
             "line": "e5 dxe5 dxe5"},
        ],

        # ── Fianchetto: White's eighth move after 7...e5 ───────────────────
        "d4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O O-O d6 c4 Nbd7 Nc3 e5": [
            {"san": "e4", "severity": "playable", "tier": "Structure",
             "why": "The masters' main line, one club game in five. 8...exd4 9.Nxd4 Re8, and the rook and the knight on f6 both hit e4.",
             "line": "exd4 Nxd4 Re8"},
            {"san": "d5", "severity": "playable", "tier": "Structure",
             "why": "One club player in seven closes the centre. 8...a5, and after 9.e4, the club's usual reply, 9...Nc5: with your pawn on a5, b2–b4 cannot drive the knight away cheaply.",
             "line": "a5 e4 Nc5"},
        ],

        # ── Fianchetto: White's ninth move after 8...dxe5 ──────────────────
        "d4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O O-O d6 c4 Nbd7 Nc3 e5 dxe5 dxe5": [
            {"san": "e4", "severity": "playable", "tier": "Structure",
             "why": "Three club players in ten. 9...c6 takes d5 away from the knight, and ...Qe7 and ...Nc5 follow.",
             "line": "c6"},
        ],

        # ── Fianchetto: White's tenth move after 9...h6 ────────────────────
        "d4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O O-O d6 c4 Nbd7 Nc3 e5 dxe5 dxe5 Bg5 h6": [
            {"san": "Be3", "severity": "playable", "tier": "Structure",
             "why": "Three club players in ten. 10...c6 11.Qc2 Qe7, and ...Ng4 hits the bishop when you want.",
             "line": "c6 Qc2 Qe7"},
        ],

        # ── Colle: White's third move after 2.e3 g6 ────────────────────────
        "d4 Nf6 e3 g6": [
            {"san": "Bd3", "severity": "playable", "tier": "Foundation",
             "why": "A quarter of club games. 3...Bg7 4.Nf3 O-O is the chapter by another order.",
             "line": "Bg7 Nf3 O-O",
             "see": "kid#colle"},
            {"san": "f4", "severity": "playable", "tier": "Structure",
             "name": "Stonewall setup",
             "why": "One club player in twelve. 3...Bg7 4.Nf3 O-O 5.Bd3 d6 6.O-O c5, and the pawn hits d4 before White can attack.",
             "line": "Bg7 Nf3 O-O Bd3 d6 O-O c5"},
        ],

        # ── Colle: White's fourth move after 3.Nf3 Bg7 ─────────────────────
        "d4 Nf6 e3 g6 Nf3 Bg7": [
            {"san": "Be2", "severity": "playable", "tier": "Structure",
             "why": "Castle and play ...d6 and ...e5 as in the chapter.",
             "line": "O-O O-O d6 c4 e5"},
            {"san": "c4", "severity": "playable", "tier": "Structure",
             "why": "Castle; after 5.Nc3 d6 6.Be2 e5 the break comes at once.",
             "line": "O-O Nc3 d6 Be2 e5"},
        ],

        # ── Colle: White's sixth move after 5...d6 ─────────────────────────
        "d4 Nf6 e3 g6 Nf3 Bg7 Bd3 O-O O-O d6": [
            {"san": "b3", "severity": "playable", "tier": "Structure",
             "why": "One club player in six. Break at once: 6...e5 7.dxe5 dxe5, and the d-file opens with the bishop on d3 in front of your queen.",
             "line": "e5 dxe5 dxe5 e4 Qe7"},
            {"san": "c3", "severity": "playable", "tier": "Structure",
             "why": "One club player in eight. 6...Nc6 7.e4 e5, and the centre is balanced.",
             "line": "Nc6 e4 e5"},
        ],

        # ── Colle: White's eighth move after 7...e5 ────────────────────────
        "d4 Nf6 e3 g6 Nf3 Bg7 Bd3 O-O O-O d6 Nbd2 Nc6 c3 e5": [
            {"san": "e4", "severity": "playable", "tier": "Structure",
             "why": "A quarter of club games. Take: 8...exd4 9.cxd4 a5, and the knight can use b4.",
             "line": "exd4 cxd4 a5"},
        ],
    },
    "games": [
        {
            "id": "so-nakamura-2015",
            "name": "So vs Nakamura, Sinquefield Cup 2015: the Mar del Plata race",
            "tier": "Plans",
            "note": "The first chapter's position by another move order. So breaks on the queenside with c4–c5 and doubles on the c-file; Nakamura pushes ...h5, ...g4 and ...f3, and the attack on White's king lands first. The game ends in mate.",
            "moves": (
                "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 f3 f5 "
                "Be3 f4 Bf2 g5 Nd3 Ng6 c5 Nf6 Rc1 Rf7 Kh1 h5 cxd6 cxd6 Nb5 a6 Na3 b5 "
                "Rc6 g4 Qc2 Qf8 Rc1 Bd7 Rc7 Bh6 Be1 h4 fxg4 f3 gxf3 Nxe4 Rd1 Rxf3 "
                "Rxd7 Rf1+ Kg2 Be3 Bg3 hxg3 Rxf1 Nh4+ Kh3 Qh6 g5 Nxg5+ Kg4 Nhf3 Nf2 Qh4+ "
                "Kf5 Rf8+ Kg6 Rf6+ Kxf6 Ne4+ Kg6 Qg5#"
            ),
            "notes": {
                19: "10.f3 f5 11.Be3 f4 12.Bf2 g5 reaches the chapter's position after 12...g5.",
                24: "The chapter's position. Both sides now race.",
                26: "The knight to g6, behind the pawns.",
                30: "The rook to f7 covers the seventh rank, the defence the deep dive teaches.",
                32: "...h5, to support ...g4.",
                40: "The g-pawn goes. White's queenside play has not reached anything yet.",
                46: "The bishop comes to h6, where it joins the attack on the dark squares.",
                50: "The pawn gives itself up to open lines in front of White's king.",
                52: "The knight takes e4, and now every black piece is near the king.",
                60: "Black's pawn on g3 stands next to White's king on g2, and the rook on f1 is already inside White's camp.",
                78: "Mate. The queen and two knights finish the attack the pawns began.",
            },
        },
        {
            "id": "praggnanandhaa-erigaisi-2024",
            "name": "Praggnanandhaa vs Erigaisi, WR Chess Masters 2024: the Benoni from the Sämisch",
            "tier": "Plans",
            "note": "The Sämisch chapter's position after 10.a4, reached from 3.f3. White trades the dark-squared bishops with Bh6 and pushes the h-pawn; Erigaisi plays the queenside plan: ...Nbd7–e5, ...Rb8, ...c4 and ...b5.",
            "moves": (
                "d4 Nf6 c4 g6 f3 c5 d5 e6 e4 d6 Nc3 exd5 cxd5 Bg7 Be3 O-O Qd2 a6 a4 Qc7 "
                "Bh6 Bxh6 Qxh6 Re8 h4 Nbd7 Nge2 Rb8 h5 Ne5 Ng3 Qe7 Be2 c4 a5 b5 axb6 Rxb6 "
                "Ra2 Bd7 O-O Reb8 Rfa1 Bc8 Nd1 Nfd7 hxg6 fxg6 Rc1 Rb4 Rc2 Nc5 Ne3 Qf6 "
                "Nh5 Qe7 Ng3 Qf6 Nh5 Qe7 f4 Ned3 Nxc4 gxh5 Nxd6 Bg4 Bxd3 Nxd3 Rxa6 Nxb2 Qg5+"
            ),
            "notes": {
                19: "The Sämisch chapter's position after 10.a4. Erigaisi plays 10...Qc7; the course plays 10...Re8.",
                22: "Bh6 trades the dark-squared bishops. Take, and the king stays safe on g8.",
                26: "The knight heads for e5. Only f3–f4 can drive it away, and White waits until move 31 to play it.",
                28: "The rook goes behind the b-pawn.",
                30: "The knight lands on e5.",
                34: "...c4 gives the knight d3 and frees c5 for the other knight.",
                36: "The queenside break.",
                38: "The b-file is open, and the rook is on it.",
                71: "The game ended here in a draw.",
            },
        },
        {
            "id": "dubov-andreikin-2016",
            "name": "Dubov vs Andreikin, ICC Open 2016: the fork trick",
            "tier": "Plans",
            "note": "The Pirc chapter's fork trick, by the move order 1.Nf3 g6 2.e4 Bg7 3.d4 d6. Dubov chooses the masters' 8.Bd3. Andreikin trades the light-squared bishop for the knight on f3, keeps pressure on d4, and wins the endgame.",
            "moves": (
                "Nf3 g6 e4 Bg7 d4 d6 Bc4 Nf6 Nc3 O-O O-O Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4 c6 "
                "c3 Nd7 Bg5 Nf6 Bc2 Bg4 h3 Bxf3 Qxf3 Qd5 Qf4 Rfe8 Rfe1 Nh5 Qg4 e6 "
                "Qh4 h6 Be3 Qd8 Qg4 Nf6 Qf3 Qd5 Qg3 a5 a4 Nh5 Qh4 Qd8 Qg4 Nf6 Qg3 Nd5 "
                "Bd2 h5 Rad1 Qc7 Qf3 Rf8 g3 Qd8 Bc1 Rc8 Kg2 Rc7 g4 Nf6 Bb3 Qd7 Bg5 Nh7 "
                "Bf4 hxg4 hxg4 Rcc8 Qh3 Rfe8 Rh1 Nf6 Be5 c5 Rh2 cxd4 cxd4 Qc6+ Qf3 Nxg4 "
                "d5 Nxe5 dxc6 Nxf3 cxb7 Nxh2 bxc8=Q Rxc8 Kxh2 Rb8 Rd3 Bxb2 Kg2 Kg7 "
                "Bd1 Rb4 Rd7 Kf6 Ra7 Bd4 Rd7 Bb6 Rd3 Rb2 Rf3+ Kg7 Kf1 f5 Be2 Kf6 Bb5 g5 "
                "Be2 g4 Rc3 Rb4 Rc6 Kg5 Rxe6 Rb1+ Kg2 Rb2 Kf1 f4 Re5+ Kf6 Re4 f3 Bd3 Rxf2+ "
                "Ke1 g3 Rf4+ Ke5 Re4+ Kd6"
            ),
            "notes": {
                12: "The fork trick, the same position as the Pirc chapter's after 6...Nxe4.",
                14: "The fork. Dubov answers with the masters' 8.Bd3.",
                18: "...c6, to keep White's bishop out of d5.",
                26: "The bishop takes the knight that defends d4.",
                80: "The c-pawn hits d4, the target since move nine.",
                86: "The knight takes on g4 and starts a sequence that wins material.",
                96: "Rook and bishop each, and Black has an extra pawn on the kingside.",
                142: "The game ended here, 0-1.",
            },
        },
    ],
    "progression": {
        "arc": "One setup against every 1.d4: learn the four moves, then the three breaks, then which break each White system calls for.",
        "stages": [
            {
                "tier": "Foundation",
                "when": "Week one",
                "goal": "Learn the setup and the first break against each of White's main systems.",
                "learn": [
                    "The setup: 1...Nf6, ...g6, ...Bg7, ...d6 and castle. Against Qd2 and Bh6, ...c6 and ...b5 before castling.",
                    "The breaks: ...e5 against the Classical, the London, the Colle and the fianchetto; ...f5 once White closes the centre with d4–d5.",
                    "The two traps: the London's 9.dxe5 dxe5 10.Nxe5 Nxe5 11.Bxe5 Rxe5, and the Jobava's 5.e5 Nh5.",
                ],
                "drill": "Play the Classical, London, Colle and Jobava chapters in Learn and Drill until the first ten moves come without thinking.",
                "mistake": "Castling straight into the Jobava's Qd2 and Bh6. Against that setup the king waits.",
                "ready": "You know which break you are playing by move six.",
            },
            {
                "tier": "Structure",
                "when": "Weeks two to six",
                "goal": "Know the three structures and what each side wants.",
                "learn": [
                    "The Mar del Plata chain: c4, d5 and e4 against d6, e5 and f4. White breaks with c5, you with ...g5 and ...g4.",
                    "The Benoni structure of the Sämisch and the Four Pawns: the open e-file, the rook on e8 against e4, and ...b5 on the queenside.",
                    "The fork trick in the Pirc, and the closed centre with ...a5 and a knight on c5.",
                ],
                "drill": "Play each chapter in Test until every plan card makes sense before you reach it.",
                "mistake": "Defending on the queenside in the Mar del Plata. Every move spent there is a move your attack does not get.",
                "ready": "You can say in one sentence what you want by move twelve of any chapter.",
            },
            {
                "tier": "Plans",
                "when": "Months two to four",
                "goal": "Play the race and punish the club mistakes.",
                "learn": [
                    "The deep dive: ...Nf6, ...Ng6, ...Rf7 and ...g4 against c4–c5 and Nb5.",
                    "The model games: Nakamura's attack against So, Erigaisi's queenside plan against Praggnanandhaa, and Andreikin's fork trick against Dubov.",
                    "Where club players go wrong: 10.Nxe5 in the London, 6.e5 in the Four Pawns, Be2 or b4 too early in the 6.Bd3 chapter.",
                ],
                "drill": "Run Punish the blunder on this course until every refutation comes first time.",
                "mistake": "Opening the centre yourself in the Mar del Plata. The locked centre is what makes your attack safe.",
                "ready": "You have won a game with the kingside pawn storm.",
            },
            {
                "tier": "Mastery",
                "when": "Ongoing",
                "goal": "Choose the right break against the systems the course only touches.",
                "learn": [
                    "The Averbakh, the Makogonov and the Exchange Variation, from the deviation panels and the When they leave tab.",
                    "The Trompowsky and the Torre, where the bishop hits your knight before White commits.",
                    "Endings from the Benoni structure, where your queenside majority decides.",
                ],
                "drill": "Spar against club opponents from the Play page until you reach the end of your preparation more often than you leave it.",
                "mistake": "Playing the same move in every position. ...Nbd7 against the Four Pawns leaves White's centre alone and costs two thirds of a pawn, where ...c5 hits it at once.",
                "ready": "You have an answer ready for every White second and third move.",
            },
        ],
        "study": "Hikaru Nakamura and Teimour Radjabov have played the King's Indian for twenty years, and the masters explorer has hundreds of their games in these lines.",
        "next": "The Slav is a solid alternative against 1.d4, and the Sicilian is the way to unbalance the game against 1.e4.",
    },
}
