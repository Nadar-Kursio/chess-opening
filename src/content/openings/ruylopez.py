OPENING = {
    "id": "ruylopez",
    "name": "Ruy Lopez (Spanish Game)",
    "eco": "C60–C99",
    "section": "open",
    "orientation": "white",
    "tagline": "The most respected opening in chess. Slow pressure that never goes away.",
    "level": "Intermediate → World Championship",
    "theory": {
        "big_idea": "3.Bb5 attacks the knight that defends e5. The threat is not immediate (after 4.Bxc6 dxc6 5.Nxe5?! Qd4 the pawn comes straight back), but it is a permanent nagging question. White's real plan is to build the centre with c3 and d4 while Black's pieces are tangled defending e5, then manoeuvre the knight to g3 and attack the kingside. It is the opening of long-term positional pressure.",
        "structure": "White gets a broad centre with pawns on d4 and e4 supported by c3. Black usually plays ...d6 and ...b5 and then either holds with ...c5 (the Chigorin) or breaks with ...d5 (the Marshall Attack, a whole-pawn gambit). The Exchange Variation produces a completely different structure: Black gets doubled c-pawns but the bishop pair.",
        "white_plans": [
            "The Spanish manoeuvre: Nb1–d2–f1–g3 (sometimes on to f5 or h5), the classic slow build-up toward a kingside attack.",
            "Establish the pawn centre with c3 and d4, then decide whether to release the tension with d5 (closing) or dxe5 (opening).",
            "The Exchange Variation: 4.Bxc6 dxc6 wrecks Black's queenside pawn structure. White plays for a winning king-and-pawn endgame from move four.",
            "Against 3...d6, the club's most common answer, and 3...Bc5, strike with d4 at once (with c3 first against the bishop). Once Black's d-pawn has moved, your bishop pins the knight on c6 to the king, and the pin is what wins material.",
            "a4 undermining Black's b5–c6 queenside chain.",
        ],
        "black_plans": [
            "The Breyer/Chigorin retreat: re-route the knight from c6 to b8–d7 or a5–c4 and slowly untangle.",
            "The Marshall Attack: sacrifice a pawn with ...d5 for a lasting initiative against White's king.",
            "The Berlin Defence: force an early queen trade and head for a slightly worse but extremely tough endgame with the bishop pair. This is the opening that ended Kasparov's title reign.",
            "Break with ...d5 or ...f5 once White's centre is committed.",
            "Hold e5 with ...d6 (the Steinitz, the club's most common answer to 3.Bb5) or aim at f2 with ...Bc5 (the Classical). Both leave the knight on c6 pinned once the d-pawn moves.",
        ],
        "traps": [
            "The Noah's Ark Trap: 3...a6 4.Ba4 d6 5.d4 b5 6.Bb3 Nxd4 7.Nxd4 exd4 8.Qxd4?? c5! 9.Qd5 Be6 10.Qc6+ Bd7 11.Qd5 c4 and the queenside pawns have built a box around the bishop. Play 8.a4, the engine's move, or 8.c3 as a gambit, and there is no trap.",
            "The Tarrasch Trap (Steinitz Defence): 3...d6 4.d4 Bd7 5.Nc3 Nf6 6.O-O Be7 7.Re1 O-O?! 8.Bxc6! Bxc6 9.dxe5 dxe5 10.Qxd8 Raxd8 11.Nxe5 and White is a clean pawn up. Taking back on e4 makes it worse: 11...Bxe4 12.Nxe4 Nxe4 13.Nd3, and the rook on e1 pins the knight against the bishop on e7.",
            "The Mortimer Trap (Black's trap, Berlin): 3...Nf6 4.d3 Ne7!? 5.Nxe5?! c6! and the bishop is attacked while ...Qa5+ would fork king and knight. Every answer loses material. 6.Nc4 is the natural one, and then 6...cxb5?? 7.Nd6# is mate, but 6...d6 leaves the knight on c4 with no good square, and Black comes out a piece for two pawns ahead. Against 4...Ne7, just castle.",
            "Never grab with 4.Bxc6 dxc6 5.Nxe5?!, because 5...Qd4! forks e5 and e4. The pawn comes back, the queens come off, and Black has the two bishops in the endgame.",
        ],
        "who": "Play this if you are willing to invest in theory and you enjoy squeezing opponents slowly. It rewards patience and understanding, not memorised tricks.",
    },
    "lines": [
        {
            "name": "Closed Spanish: Chigorin",
            "slug": "chigorin",
            "note": "The classical main line, played in thousands of grandmaster games. Both sides develop fully before the fight begins.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 18, "games": 10709, "white": 34, "draw": 50, "black": 16},
            "plan": {
                "structure": 'italian-big-centre',
                "tier": 'Structure',
                "point": "Eleven quiet moves bought you a centre nobody can take away: d4 and e4 propped by c3, with h3 making sure ...Bg4 never undermines it. Now you choose what kind of game this is, and Black does not get a vote.",
                "next": [
                    '12.Nbd2 first, always. The knight is going d2–f1–g3 and it takes the longest road, so it leaves last and starts earliest.',
                    'If Black holds the tension with 12...Nc6, close it: 13.d5! Nd8 14.a4 and the game is decided on the wings. This is the Karpov squeeze in the model game below.',
                    'If Black releases with 12...cxd4 13.cxd4, you have the duo and the open c-file. Black\'s knight comes back with 13...Nc6, and the deep dive shows what to do next: 14.Nb3, Be3 and Rc1.',
                ],
                "endgame": 'Queens off, the space is still yours: pawns on d4 and e4 against d6 and e5, and your king can walk to e3 behind them. Watch the queenside. Black\'s pawns on b5 and c5 are already halfway up the board, and if ...c4 and ...b4 come with pieces behind them, Black is the one playing for a win.',
            },
            "notes": {
                5: "The Spanish bishop. It does not win the e5-pawn, but it asks a question Black has to answer for the next thirty moves.",
                6: "The Morphy Defence. Black kicks the bishop first and asks it to make a decision. This gains the option of ...b5 later.",
                7: "Retreating along the diagonal, keeping the pressure and the future option of Bxc6 at a better moment.",
                8: "Hitting e4. White will not defend it with d3. Instead comes the famous temporary pawn sacrifice.",
                9: "Castling and leaving e4 to its fate. If 5...Nxe4, then 6.d4 opens the centre against the knight and the king still on e8, and White wins the pawn back: that is the Open Spanish, its own chapter.",
                10: "The Closed Defence. Black develops the bishop, gets ready to castle and leaves e4 alone.",
                11: "Now the e-pawn is properly defended and the rook sits on the file it will fight on.",
                12: "Necessary now. With the rook guarding e4, White was threatening to take on c6 and then on e5 and win a pawn, so Black kicks the bishop away first.",
                13: "The bishop retreats to its long-term home. From b3 it will keep staring at f7 and the a2–g8 diagonal for the rest of the game.",
                14: "Shoring up e5 and finally freeing the c8-bishop.",
                15: "Preparing d4 and giving the bishop the retreat square c2 in advance. Not 8.h3, which a quarter of club players choose: 8...Na5 hits the bishop while c2 is still blocked by its own pawn, and the bishop pair is gone. The engine rates it more than half a pawn worse.",
                16: "King safety.",
                17: "Almost always played in the Ruy: it stops ...Bg4 pinning the knight, which would undermine the defence of d4.",
                18: "The Chigorin plan. The knight goes to the edge on purpose to hit the b3-bishop, and later returns via c6 or c4.",
                19: "The bishop finds its final home. It now aims at h7, down the future attacking diagonal.",
                20: "Black challenges the centre before White gets in d4 for free.",
                21: "White finally plays the break, with maximum support. Now the whole game is about whether White plays d5 (closing the centre and attacking on the kingside) or keeps the tension.",
                22: "Black's queen takes up its standard post, adding pressure to e5 and c-file.",
            },
        },
        {
            "name": "Steinitz Defence: 3...d6 4.d4",
            "slug": "steinitz",
            "note": "The reply club players choose most often against 3.Bb5. Black props up e5 with a pawn and shuts in the f8-bishop to do it. 4.d4 asks the question at once, the knights come off on d4, and you castle long with the d-file already open.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 d6 d4 exd4 Nxd4 Bd7 Nc3 Nxd4 Bxd7+ Qxd7 Qxd4 Nf6 Bg5 Be7 O-O-O",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 6, "games": 680, "white": 42, "draw": 37, "black": 21},
            "plan": {
                "tier": 'Plans',
                "point": "Material is level, seven pawns each, and every trade so far has left you further ahead in development. Your queen stands in the middle of the board, your rook is already on the half-open d-file facing the pawn on d6, and your king is on c1. Black's d-pawn is backward, and the bishop on e7 has to guard it.",
                "next": [
                    "If they castle short, as half of club players do here, 11.Kb1 first, then h4 and g4: with the kings on opposite wings, your pawns can march at Black's king.",
                    "If 10...h6, 11.Bxf6 Bxf6 12.e5 opens the centre while Black's king is still on e8. If they castle long instead, 11.Qxa7 takes the pawn in front of the king.",
                    "Keep the queen on d4 until something asks her to move: with the rook behind her she presses d6, and she watches a7.",
                ],
                "endgame": "Trades help you while the d6-pawn is weak. With the queens off, a rook on d1 and a knight heading for d5 or f5 tie Black to the backward pawn.",
            },
            "notes": {
                6: "The Steinitz Defence, and the reply club players choose most often here. Black props up e5 with a pawn, but the pawn on d6 shuts in the bishop on f8.",
                7: "Strike at the centre at once. The knight on c6 is pinned to the king by your bishop, so it cannot take on d4 or e5, and Black has to decide about e5 now.",
                8: "The most common club reply: Black gives up the centre to keep the pawn on d6.",
                9: "Take back with the knight, which now hits the pinned knight on c6 a second time.",
                10: "Black breaks the pin before it costs anything. Club players choose it almost every time.",
                11: "Develop the knight and cover d5. It is the masters' most common move here.",
                12: "The most common club reply: Black trades knights to free the position.",
                13: "Take the bishop with check first. 7.Qxd4 at once lets Black trade off your bishop with 7...Bxb5, and the engine rates that half a pawn worse for you.",
                14: "Black takes back with the queen, as every club player does.",
                15: "Now take the knight. Your queen stands in the middle of the board. ...c5 can push her back, but it leaves a hole on d5 that no black pawn can ever cover.",
                16: "Black develops, the choice of two club players in three.",
                17: "Pin the knight and get ready to castle long. The natural move is 9.O-O; the engine rates 9.Bg5 more than half a pawn higher, because after castling long your rook lands on d1 at once, on the file where Black's pawn on d6 is backward.",
                18: "Black unpins, the reply almost every club player chooses.",
                19: "Castle long. The rook lands on d1 behind your queen and faces the pawn on d6. Not 10.O-O, which a fifth of club players choose: the rook stays on f1, away from the d-file, and after 10...h6 11.Bh4 Qg4 Black's queen is in the game. The engine rates it about seven tenths of a pawn worse.",
            },
        },
        {
            "name": "Morphy Exchange Variation (4.Bxc6)",
            "slug": "exchange",
            "note": "White voluntarily gives up the bishop pair to ruin Black's structure. A pure, teachable endgame plan you can play at any level.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5 Nb3 Qxd1 Rxd1 Bd6",
            "tier": "Structure",
            "drill": True,
            "record": {"at": 8, "games": 10697, "white": 25, "draw": 55, "black": 20},
            "plan": {
                "structure": 'crippled-majority',
                "tier": 'Structure',
                "point": "You have traded your best bishop for a structural fact that lasts until the last pawn: four healthy kingside pawns against three, and four queenside pawns against three that can never make a passer because two of them stand on the c-file.",
                "next": [
                    '10.Na5, the masters\' move and the engine\'s: the knight hits b7 and keeps the bishop on c8 tied to it. The natural 10.Nc3 lets Black finish developing with 10...Be6, and the engine calls that level.',
                    'If they answer 10...b5, play 11.a4 at once and open the a-file while Black\'s king and pieces are still in the middle.',
                    'Trade rooks, not minor pieces. Every rook that comes off makes the kingside majority a step closer to a passed pawn; the bishop pair needs open lines and a rook to be worth anything.',
                    'f4 and e5 at the right moment, when ...f6 has left dark holes and the bishops have nothing to aim at.',
                ],
                "endgame": 'This is the endgame. You played move four to reach it. Push the kingside majority to make a passer; Black pushes the queenside majority and gets nothing, because the doubled c-pawn is one pawn doing the work of two. If every piece comes off, the pure king and pawn ending is winning for White. Say that out loud before you trade the last rook.',
            },
            "notes": {
                7: "Straight to the point. White doubles Black's pawns on the c-file, and once the centre pawns are traded White will have four healthy kingside pawns against three.",
                8: "Taking toward the centre, which opens the d-file and frees the c8-bishop. 4...bxc6 is the other capture, and the deviation panel shows what it costs.",
                9: "Castle, and leave e5 alone. Not 5.Nxe5, the move club players choose most here: 5...Qd4 hits the knight and e4 at once, the pawn comes back and Black has the two bishops. The structure is the point of this line: if all the pieces come off, White's four kingside pawns can make a passed pawn and Black's four queenside pawns, with two of them on the c-file, cannot.",
                10: "Ugly but necessary, propping up e5 without allowing Nxe5.",
                11: "Opening the position for the pieces while Black's structure is compromised.",
                12: "Black must take, otherwise White simply builds up.",
                13: "Recapture with the knight and keep the queens on. Not 7.Qxd4, which a third of club players choose: 7...Qxd4 8.Nxd4 trades queens before you have any lead to keep, and Black develops with ...Bd7 and ...O-O-O. The engine rates it a little better for Black.",
                14: "Kicking the knight and grabbing space. Black's compensation for the structure is the bishop pair and open lines.",
                15: "Retreating to a useful square and eyeing c5 and a5. Not 8.Nf5, a fifth of club players' choice: 8...Qxd1 9.Rxd1 Bxf5 10.exf5 and the knight is gone for a bishop, with your f-pawn doubled. The engine rates it more than half a pawn worse.",
                16: "Black trades queens. It removes White's lead in development, and it also takes the game one step closer to the endgame White chose this variation for.",
                17: "White recaptures with the rook, keeping a comfortable endgame edge. Play on: Nc3, Be3, Rd2 and grind the queenside.",
                18: "Black develops actively and will follow with ...Ne7, ...Be6 and try to make the two bishops count in an open position.",
                6: "The Morphy Defence. Black puts the question to the bishop first, which is exactly what invites the Exchange Variation.",
            },
        },
        {
            "name": "Berlin Defence: the Berlin Wall",
            "slug": "berlin",
            "note": "The world-championship drawing weapon. Black gives up castling rights and the queens come off by move eight.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Ke8 h3 Be7",
            "tier": "Plans",
            "drill": True,
            "record": {"at": 6, "games": 35191, "white": 20, "draw": 67, "black": 13},
            "plan": {
                "structure": 'crippled-majority',
                "tier": 'Plans',
                "point": "The same structural bargain as the Exchange Variation, with two differences that decide everything: your pawn on e5 cramps Black, and Black owns the bishop pair in a position with no queens to harass. You are pressing, not attacking.",
                "next": [
                    '11.Bg5, the engine\'s move: it offers to trade the dark-squared bishops, and every trade takes the sting out of Black\'s bishop pair. 11.Bf4 is almost as good.',
                    'If they answer 11...h5, the engine\'s line brings the knight round: 12.Ne2 and then Nf4, where it hits the pawn on h5 and watches d5.',
                    'Ne2 and Ng3, to challenge the knight on f5, the black piece that holds the kingside together. Do not aim a knight at d6: the pawn on c7 still covers it.',
                    'g4 and Rd1, then the king walks up toward e3. In a queenless middlegame the king is a piece. Bring it out before the rooks come off, not after.',
                ],
                "endgame": 'Your kingside majority is real and Black\'s queenside majority is not, so pure pawn endings favour you. But Black\'s two bishops in an open position are worth about the same, which is why the Berlin holds. Press for forty moves, take the draw without complaint, and know that this is the position Kramnik used to take the title off Kasparov without losing a game.',
            },
            "notes": {
                6: "The Berlin. Instead of kicking the bishop, Black immediately counterattacks e4.",
                7: "White ignores the threat, again. This is the whole flavour of the Ruy Lopez.",
                8: "Black takes. It is not really a pawn win (White regains it by force), but it changes the structure permanently.",
                9: "Opening the centre against the loose knight on e4.",
                10: "The knight retreats to a passive but resilient square, blocking the d-file.",
                11: "Now the trade comes, wrecking Black's queenside structure again.",
                12: "Forced.",
                13: "White wins the pawn back and Black's knight must move again.",
                14: "The knight finds an active square.",
                15: "The defining moment. Queens come off and Black cannot recapture with a rook.",
                16: "Black's king takes on d8 and has lost the right to castle. In return, Black owns the bishop pair and a rock-solid structure. The engine says roughly equal; humans find it miserable to attack.",
                17: "White develops and controls d5/e4.",
                18: "The king starts walking home by hand: Ke8, then ...Be7, ...h6, ...Kf8 and eventually ...Kg8 or ...Kc7.",
                19: "Stopping ...Bg4 and making luft.",
                20: "Black completes the plan. This exact position has been played hundreds of times at the highest level and is the reason 3.Bb5 Nf6 is called the Berlin Wall.",
            },
        },
        {
            "name": "Berlin Defence, 4...Bc5: the fork trick",
            "slug": "berlin-bc5",
            "note": "Against 4.O-O, more club players answer 4...Bc5 than take on e4. The bishop aims at f2, and 5.Nxe5 takes the pawn it left behind: after 5...Nxe5 6.d4 the pawn forks bishop and knight, and the piece comes back with the centre.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Bc5 Nxe5 Nxe5 d4 Bxd4 Qxd4 Nc6 Bxc6 dxc6 Qxd8+ Kxd8 Nc3",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 8, "games": 1232, "white": 36, "draw": 41, "black": 23},
            "plan": {
                "structure": 'crippled-majority',
                "tier": 'Structure',
                "point": "Material is level, seven pawns each, and the queens are gone. You have the Exchange Variation's structure without having given anything for it: four kingside pawns against three, Black's queenside pawns doubled on the c-file, and Black's king on d8 with no castling. Neither side has the bishop pair.",
                "next": [
                    "Develop with gain of time against the king: Bf4 or Bg5, then Rd1+ on the open file.",
                    "If they play 10...Be6, carry on with Bf4 and Rd1+: the bishop on e6 does not stop the rook coming to d1 with check.",
                    "Then the kingside pawns: f4 and e5, to take squares from the knight on f6 and start making a passed pawn.",
                ],
                "endgame": "This is the ending the Exchange Variation aims for, with the queens off already. Trade pieces, not pawns: every trade brings the pawn ending closer, and in the pawn ending your four kingside pawns make a passer and Black's four queenside pawns cannot.",
            },
            "notes": {
                6: "The Berlin: Black hits e4 instead of kicking the bishop.",
                7: "Castle and leave e4 alone, as in the Berlin chapter.",
                8: "The bishop aims at f2 and Black keeps the queens on. More club players choose it here than any other move.",
                9: "Take the pawn. The knight looks loose on e5, but the fork on the next move gets the piece back. Masters play 5.c3 more often; the engine prefers 5.Nxe5.",
                10: "Black takes back, the usual answer.",
                11: "The fork. The pawn hits the bishop on c5 and the knight on e5 at once, and one of them is lost.",
                12: "The club's most common reply, and already a mistake: the bishop takes a pawn, but it was Black's best piece, and the queen takes it back with a hit on the knight. The masters' 6...a6 and 6...c6 are in the deviation panel.",
                13: "Recapture. The queen attacks the knight on e5.",
                14: "The knight steps back and hits your queen.",
                15: "Take the knight. Black's pawns end up doubled on the c-file, the structure from the Exchange chapter.",
                16: "Black takes back toward the centre, and the queens face each other on the open d-file. Most club players take with the b-pawn instead: then 9.e5 hits the knight, and the engine gives you almost two pawns. The deviation panel has it.",
                17: "Trade queens. Black's king has to take back, and it loses the right to castle.",
                18: "Forced.",
                19: "Develop, and cover d5 and e4. Your bishop comes out next with a gain of time against the king on d8.",
            },
        },
        {
            "name": "Classical Defence: 4.c3 and 7.Kf1",
            "slug": "classical",
            "note": "One club player in eight answers 3.Bb5 with 3...Bc5, aiming at f2. 4.c3 builds the centre with a gain of time, and against the club's favourite 4...d6 the pawns chase the bishop until 7.Kf1, a king move that wins material.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 Bc5 c3 d6 d4 exd4 cxd4 Bb4+ Kf1 Bd7 Qa4 Nge7 d5",
            "tier": "Foundation",
            "drill": True,
            "record": {"at": 6, "games": 2007, "white": 38, "draw": 40, "black": 22},
            "plan": {
                "tier": 'Foundation',
                "point": "Your king is on f1 and will not castle, and it does not matter. Black's bishop on b4 and knight on c6 are tied to each other: the queen on a4 hits the bishop, its only defender is the knight, and your d-pawn now hits the knight. Something falls, and the engine gives you almost four pawns.",
                "next": [
                    "If they play 9...f5, take the knight: 10.dxc6, and after 10...bxc6 step the bishop back to d3, out of the pawn's way.",
                    "If the knight on c6 moves, take the bishop on b4 with the queen.",
                    "Later, g3 and Kg2 tuck your king away by hand, and the rook from h1 joins the game.",
                ],
                "endgame": "A piece up, trade pieces, not pawns. Every trade makes the extra piece count for more, and in an ending a knight or bishop beats a pawn or two.",
            },
            "notes": {
                6: "The Classical Defence. The bishop takes the a7–g1 diagonal and aims at f2.",
                7: "Build the centre. The pawn prepares d4, which will hit the bishop on c5. Masters play 4.O-O about as often; the engine prefers 4.c3. Not 4.Bxc6, which more than a quarter of club players choose: 4...dxc6 gives Black the two bishops and an open d-file, and the engine rates it more than half a pawn worse.",
                8: "The club's most common reply, and already a mistake. With the pawn gone from d7, your bishop pins the knight on c6 to the king, and your d-pawn is coming to d4 and d5.",
                9: "Hit the bishop and the e5-pawn at once. 5...Bb6? runs into 6.d5, and the pinned knight is lost. Not 5.O-O, which some club players choose: it gives Black time for ...a6, and the chance to win material is gone. The engine rates it a pawn and a half worse.",
                10: "Black takes, nine club players in ten.",
                11: "Recapture, and you have the pawn duo on d4 and e4.",
                12: "The check, four club players in five: the bishop gets out of the pawn's way with a gain of time.",
                13: "The strongest move by far. Half of club players block the check with 7.Nc3 and a third with 7.Bd2, and both let Black out: after 7.Bd2 Bxd2+ the bishop is traded off, and 7.Nc3 leaves the knight pinned. On f1 your king is safe enough, and the bishop on b4 is loose: a3 and Qa4 both hit it. The engine rates 7.Kf1 two pawns better than either.",
                14: "Black unpins the knight, the choice of two club players in three.",
                15: "The queen hits the bishop on b4, and its only defender is the knight on c6.",
                16: "The engine's defence: the other knight covers c6 a second time.",
                17: "Hit the knight on c6 again. It cannot move without dropping the bishop on b4 to your queen.",
            },
        },
        {
            "name": "Morphy Defence, Anderssen Variation (5.d3)",
            "slug": "anderssen",
            "note": "The small centre, and the fashionable answer at the top today: no d4, no Marshall, no Open Spanish. It is the Spanish squeeze with two hundred pages of theory left out.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 d3 b5 Bb3 Be7 O-O d6 c3 O-O Re1 Na5 Bc2 c5 Nbd2",
            "tier": "Plans",
            "drill": True,
            "record": {"at": 9, "games": 6705, "white": 34, "draw": 42, "black": 24},
            "plan": {
                "structure": 'open-game-small-centre',
                "tier": 'Plans',
                "point": "The Spanish position without the Spanish theory: pawns on d3 and e4 against d6 and e5, every piece where it wanted to go, and nothing on the board that Black's preparation was written about. You gave up the big centre and bought a game where understanding beats memory.",
                "next": [
                    '12.Nf1 and 13.Ng3. The knight tour is the plan, not a preliminary to it. After 11...Nc6 it is what nine of every ten master games play.',
                    'If they play 11...Re8 instead, nothing changes: 12.Nf1 and the tour goes on.',
                    'h3 before Black gets in ...Bg4. The pin on f3 is the one thing that makes the d3–d4 break awkward later.',
                    'd3–d4 is a reward, not a move. Play it when the tour is finished and the knight on a5 is still out of the game, not the moment it becomes legal.',
                ],
                "endgame": 'Fewer breaks means fewer weaknesses, so these endings are long and level. Your edge, when there is one, is the better minor piece: a knight that reaches d5 or f5 outweighs a bishop looking at its own pawn chain.',
            },
            "notes": {
                6: "The Morphy Defence. Black asks the bishop the question before anything else, and after 4.Ba4 Nf6 it is White who chooses which Ruy Lopez this becomes.",
                7: "The bishop steps back along the diagonal, still eyeing c6 and keeping Bxc6 in reserve for a better moment.",
                8: "Hitting e4. The Closed Ruy answers by castling and letting the pawn go; this line answers by defending it.",
                9: "The Anderssen Variation. One small move, and everything Black has prepared for is gone: no Marshall, no Open Spanish, no ...Nxe4 at all, because the pawn is defended by a pawn. Adolf Anderssen played it against Morphy in their 1858 match, and today it is one of the main moves at the top.",
                10: "The most popular reply. Black gains queenside space and pushes the bishop to the square it was going to anyway.",
                11: "Home. From b3 the bishop looks down the a2–g8 diagonal at f7 for the rest of the game.",
                12: "Modest and flexible, keeping ...O-O and ...d6 both in hand. The sharper 5...Bc5 aims the bishop at f2 instead.",
                13: "King safety, and the rook on f1 is not in a hurry.",
                14: "Propping up e5 for good. Both sides now have small centres, and the game is decided by manoeuvring rather than by a break.",
                15: "The Ruy's other constant. It gives the bishop c2 to retreat to and keeps d3–d4 in reserve for the day every piece supports it. Masters split three ways here: 8.a4 and 8.a3 are each played a little more often, to keep the bishop on the a2–g8 diagonal, and the engine rates all three about the same. The course plays 8.c3 because it leads to the same plans as the Closed Ruy.",
                16: "Castling.",
                17: "The rook does not have to hold e4 here (the pawn on d3 already does), so it takes e1 for the future, when the centre finally opens. That freedom is what you bought with the small centre.",
                18: "The Chigorin manoeuvre, exactly as in the Closed Ruy: hit the bishop before White has time for a4.",
                19: "The bishop's third square in eight moves, and the one it stays on. All but two of 1,478 master games play it here.",
                20: "Queenside space, and it gives the a5-knight c6 to come back to. What the knight cannot do is jump to c4, because the pawn on d3 covers that square. That is one more small thing the little centre pays for.",
                21: "The tour begins: Nf1 and Ng3 next, and only after that does anyone think about d4.",
            },
        },
        {
            "name": "Open Spanish (5...Nxe4)",
            "slug": "open-spanish",
            "note": "Black takes the pawn and changes the game. The centre opens on move six, and the knight on e4 becomes the most argued-about piece in the whole opening.",
            "moves": "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3 Bc5 Nbd2 O-O Bc2 f5 Nb3",
            "tier": "Mastery",
            "drill": True,
            "record": {"at": 10, "games": 8147, "white": 27, "draw": 57, "black": 16},
            "plan": {
                "tier": 'Mastery',
                "point": "Nothing about this looks like a Ruy Lopez, and the assets are still the Ruy's. Your pawn on e5 is a wedge that takes d6 and f6 away and shelters nothing of Black's; Black's pawn on d5 is defended by pieces, because there is no pawn on c6 or e6 to do it. The knight on e4 is the only reason Black is not simply worse.",
                "next": [
                    '13.Nfd4 or 13.Nbd4. The knights are heading for d4 to trade off the defender of d5 and leave that pawn facing everything you own.',
                    'If they play 12...Bb6, as nearly every master does, 13.Nfd4 trades a pair of knights and leaves the d5-pawn with one defender fewer.',
                    'Leave the pawn on e5 where it is. It is worth more standing still, taking d6 and f6 from Black\'s pieces, than it is as a passed pawn nobody is escorting.',
                    'Watch f2 the whole time. With a black bishop on b6 and a knight on e4, ...Nxf2 is a real sacrifice and not a blunder. The Dilworth is in the deviation panel, and it is the move Black plays most often on move eleven.',
                ],
                "endgame": 'Count the pawns before you trade: seven each, but you have four on the kingside (e5, f2, g2, h2) against three (f5, g7, h7), and Black has four on the queenside against your three. Your extra kingside pawn is already on e5, while Black\'s queenside pawns are spread over a6, b5, c7 and d5 and need pieces to hold them.',
            },
            "notes": {
                6: "The Morphy Defence, and the move that makes the Open Spanish possible: without ...a6 and ...b5 coming, Black could never hold anything on e4.",
                7: "The retreat, keeping the pin on the c6-knight alive along the a4–e8 diagonal.",
                8: "Hitting e4.",
                9: "Castling and ignoring the pawn. Now Black gets to take it, and this is where the two big Ruy Lopez families part company.",
                10: "The Open Defence. Black takes the pawn, and the plan is to keep the knight on e4 with ...d5 rather than retreat it as in the Berlin.",
                11: "Open the centre at once, while Black's king is still on e8. The pawn hits e5, and the pawn Black took is coming back.",
                12: "Necessary before ...d5. Once the d-pawn leaves d7, the bishop on a4 would pin the knight on c6 to the king, so Black pushes the bishop off the diagonal first.",
                13: "The bishop keeps the diagonal it will spend the game arguing with the black d-pawn about.",
                14: "The point of the whole variation. One move defends the knight on e4 and shuts the b3-bishop's diagonal, and Black's extra pawn goes back next move without a complaint.",
                15: "Taking, and the pawn that lands on e5 is the best thing White owns here: it takes d6 and f6 from Black's pieces and it cannot easily be attacked.",
                16: "The natural square. The bishop props up d5, connects the rooks, and does not get in the way of anything.",
                17: "The classical move: it gives the bishop c2 and props up the d4 square for a knight. Masters play 9.Nbd2 more often today, and 9.Be3 and 9.Qe2 (the Howell Attack) are the other two.",
                18: "The most popular defence and the sharpest, with the bishop pointing at f2 the whole game.",
                19: "The fight for the e4-knight starts. The knight develops with the trade on e4 available and b3 and d4 to come.",
                20: "Castling. Black has everything out and a knight in the middle of White's position.",
                21: "The bishop has nothing left to do on b3 (the pawn on d5 shut that diagonal four moves ago), so it changes diagonals, points at h7, and clears b3 for the knight.",
                22: "Prop the knight up with a pawn instead of a piece and take kingside space. Masters prefer 11...Nxf2, the Dilworth, two games in three; it is in the deviation panel.",
                23: "Hitting the bishop and heading for d4. Black's next is almost always 12...Bb6, and then the knights come to d4 and the argument is about the d5-pawn.",
            },
        },
        {
            "name": "Marshall Attack",
            "slug": "marshall",
            "note": "The most famous pawn sacrifice in opening theory: a clean pawn on move eight for an attack that has held up for a century. This is how you take it and survive.",
            "moves": ("e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6 "
                      "d4 Bd6 Re1 Qh4 g3 Qh3 Be3 Bg4 Qd3 Rae8 Nd2 Re6 a4"),
            "tier": "Mastery",
            "drill": True,
            "record": {"at": 16, "games": 6238, "white": 13, "draw": 77, "black": 10},
            "plan": {
                "tier": 'Mastery',
                "point": "You are a clean pawn up and every black piece is pointed at your king. That is the bargain, and a hundred years later nobody has broken it in either direction: the attack has never been refuted and it has never been shown to be sound. Your job is not to win the attack. It is to survive it and then be a pawn up.",
                "next": [
                    '18...Qh5 19.axb5 and the a-file opens on the side of the board Black has no pieces on. That is the counter: not a defensive move, a second front.',
                    'Keep the queen on d3 and the knight on d2. Between them they cover f1, f3 and e4, which are the three squares the attack needs, and any piece you move off that duty has to be replaced by another.',
                    'Bxd5 is available all game. Trading the light-squared bishop for the knight costs you the bishop pair and gives Black doubled pawns after ...cxd5. It is worth it exactly when the knight is the piece holding the attack together.',
                ],
                "endgame": 'There is no famous Marshall endgame, and that is the point: reaching one means you have already won the argument, and the extra pawn is a central one. Look at the bar above and note what it is really saying: three master games in four are drawn, and White, the side that takes the pawn, wins only a few more than Black. The pawn only counts once the attack is gone.',
            },
            "notes": {
                6: "The Morphy Defence.",
                7: "The retreat.",
                8: "Hitting e4.",
                9: "Castling and ignoring it.",
                10: "The Closed Ruy move order, and the move order the Marshall needs, because the bishop on e7 is what makes ...d5 possible later.",
                11: "The rook takes the e-file and defends e4 properly.",
                12: "Gaining space and hitting the bishop, exactly as in the Closed Ruy.",
                13: "The bishop's long-term home.",
                14: "Here is the difference. Black castles instead of playing ...d6, and a pawn that has not gone to d6 can still go to d5 in one move.",
                15: "The normal move, and the one that allows it. 8.a4 and 8.h3 are the Anti-Marshalls, and both are in the deviation panel below.",
                16: "The Marshall Attack. Black gives up a whole pawn to blow the centre open with every piece ready to come at your king. Frank Marshall played it against Capablanca in New York in 1918, and lost that game, which has stopped nobody since.",
                17: "Take it. Declining is playable and it hands Black a comfortable game for nothing.",
                18: "The knight recaptures, and from d5 it hits c3, e3 and f4 while the pawn on e5 sits there as bait.",
                19: "Take the e5-pawn. After the trades on e5 you are a pawn up, and that pawn is the price Black has paid for the attack.",
                20: "Black takes back, and your rook will recapture on e5.",
                21: "White is a clean pawn up. The rook on e5 is exposed out there, and Black's next moves gain time by hitting it.",
                22: "The quiet move at the heart of a gambit. It props up the knight on d5, so that Bxd5 can always be met by ...cxd5 and White is left holding one extra pawn and nothing else.",
                23: "The main move. The pawn blocks the a7–g1 diagonal toward your king and opens a line for the c1-bishop.",
                24: "Hitting the rook and taking the b8–h2 diagonal. Every piece in a Marshall ends up pointing at h2.",
                25: "The rook goes home, still on the file it took the pawn on, and out of the way of everything.",
                26: "The move Black plays for. Now h2 is attacked twice (queen and bishop) and defended once, so White's next is not a matter of taste.",
                27: "The standard answer: the pawn blocks the bishop on d6 and hits the queen. It weakens the light squares f3 and h3 around your king for the rest of the game, and it is still correct.",
                28: "The queen takes h3, the square the g-pawn left behind, right next to your king.",
                29: "The older and more played answer, and a healthy one: it develops, it holds d4 and f2, and it keeps Bxd5 available.",
                30: "The bishop hits your queen on d1, and from g4 it also guards the queen on h3, so Bf1 never wins her.",
                31: "The key defensive move. From d3 the queen covers f1 and e4 and joins the b1–h7 diagonal, and there is nothing else on the board she does better.",
                32: "The last piece. Black is a pawn down with every single piece on an attacking square and no way to force anything. That is the Marshall in one sentence.",
                33: "The last white piece, and it comes out to defend: from d2 the knight covers f1, f3 and e4.",
                34: "The rook lift. It is heading for g6 or h6, and now there is a real threat behind the pieces.",
                35: "Your counter. Nothing on the kingside saves you by itself, so hit the one thing holding Black's queenside together while every black piece is on the other side of the board.",
            },
        },
    ],
    "deep": {
        "name": "Deep dive: the Chigorin middlegame",
        "slug": "chigorin-deep",
        "note": "From the tabiya into the real fight: the centre resolves, the knight comes home, and both sides commit to a wing.",
        "moves": "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 cxd4 cxd4 Nc6 Nb3 a5 Be3 a4 Nbd2 Bd7 Rc1 Qb7 Bb1",
        "tier": "Plans",
        "drill": True,
        "plan": {
            "structure": 'broad-centre-open-c-file',
            "tier": 'Plans',
            "point": "Thirty-five moves to reach the position the opening was designed for: a pawn duo on d4 and e4, the c-file yours, the light-squared bishop pointing at h7 and every piece on the square it wanted. Black's version of the structure still has the e5-pawn, so d4–d5 closes the centre here rather than winning space. The c-file and the battery are the assets. Now, and only now, the attack starts.",
            "next": [
                'Qe2 or Nf1 next, and the masters\' 19.Nf1 is the knight tour again: f1, g3 and then f5. Not 18...h6 19.Qc2, which looks like the obvious way to load the battery: after 19...Rfc8 20.Qd3 exd4 the engine has the game level.',
                    'If they play 18...Rfe8, the engine rates 19.d5 the same as 19.Nf1: the centre closes, the knight on c6 has to find a new road (19...Nb4), and the d4–d5 idea from the Chigorin chapter returns.',
                'Nf1–g3–f5 next. The knight is the third attacker, and three is the number an attack needs.',
                'Watch d4. Every attacking move you make on the kingside has to leave the centre standing, because ...exd4 followed by ...d5 undoes thirty-five moves of work.',
            ],
            "endgame": 'If the attack fizzles, the endgame is about the queenside, where both sides have two pawns: your a2 and b2 against a4 and b5. Black\'s pawns have advanced, and the pawn on a4 can become a target for a knight or bishop. Keep your rook on the c-file: it is the only open file on the board.',
        },
        "notes": {
            23: "The knight finally develops: to d2, of course, heading for f1 and g3. In the Ruy this knight is always the last piece out and often the most important.",
            24: "Black resolves the tension. It concedes the centre a little, but it opens the c-file and frees the c6 square for the offside knight.",
            25: "Recapturing with the pawn, keeping a broad centre on d4 and e4.",
            26: "The knight comes home from a5. Four moves for one knight, but it dragged the bishop from b3 to c2 and opened the c-file. That is the Chigorin bargain.",
            27: "White's knight also redeploys, eyeing c5 and a5 and stopping Black's queenside expansion.",
            28: "Black gains space and drives the knight away. Both sides are now committed: Black on the queenside, White on the kingside.",
            29: "Development at last. The bishop supports d4 and eyes the queenside dark squares.",
            30: "The pawn goes on, fixing White's a2-pawn as a target and taking b3 away from the knight for good.",
            31: "Back to d2, where the knight is heading for f1 and g3 exactly as planned. In the Ruy, being pushed around is not the same as being worse.",
            32: "Black completes development. Every piece is placed; now the plans collide.",
            33: "The rook takes the open file it has been waiting fifteen moves for.",
            34: "The queen slides out of the way of the rook and eyes the long diagonal.",
            35: "The Spanish battery: the bishop goes to b1 so the queen can join it on the b1–h7 diagonal and aim at h7. Masters play 18.Qe2 more often here, and the engine rates the two the same; the course plays Bb1 because it shows the plan in one move, and Qe2 is still available next.",
        },
    },
    # Deviations, keyed by the position they answer rather than by a ply number.
    # The three Ruy lines split at move three and never meet again, so most sets
    # fire in exactly one of them; the sets before the split fire in all three.
    "branches": {

        # ── ply 4 · your own third move: the three doors out of the Spanish ─────
        "e4 e5 Nf3 Nc6": [
            {"san": "Bc4", "severity": "playable", "tier": "Foundation",
             "why": "The Italian. Same first two moves, a much smaller book, and an opening you can play well after a week rather than a year. The bishop attacks f7 directly instead of leaning on the knight that guards e5. It is faster, louder, and easier for Black to meet correctly.",
             "see": "italian"},
            {"san": "d4", "severity": "playable", "tier": "Plans",
             "why": "The Scotch. It resolves the centre on move three, which is the opposite of the Spanish idea: the Ruy keeps the tension precisely so that Black has to keep answering for e5. Sound, sharp, and about a tenth of the theory.",
             "see": "scotch"},
            {"san": "Nc3", "severity": "playable", "tier": "Plans",
             "why": "The Four Knights. Note that you have not given up the Spanish at all: 4.Bb5 next move is a real line, and the Ruy's own Tarrasch Variation (3.Bb5 a6 4.Ba4 Nf6 5.Nc3) walks straight into the same structures.",
             "see": "fourknights"},
        ],

        # ── ply 6 · after 3.Bb5 — everything Black is allowed to play ───────────
        "e4 e5 Nf3 Nc6 Bb5": [
            {"san": "a6", "severity": "playable", "tier": "Foundation",
             "name": "Morphy Defence",
             "why": "The main move by a distance: Black makes the bishop decide before doing anything else. Retreat with 4.Ba4 and you are in the Closed Ruy; take with 4.Bxc6 and you are in the Exchange. Both are full openings and you should own one of them.",
             "line": "Ba4 Nf6 O-O Be7 Re1"},
            {"san": "Nf6", "severity": "playable", "tier": "Structure",
             "name": "Berlin Defence",
             "why": "Black ignores the bishop and hits e4 instead. It is completely sound, it is what strong players actually meet you with, and it leads to the queenless endgame that made Kramnik world champion. Step through the Berlin line before you meet it.",
             "line": "O-O Nxe4 d4 Nd6 Bxc6",
             "see": "ruylopez#berlin"},
            {"san": "d6", "severity": "playable", "tier": "Foundation",
             "name": "Steinitz Defence",
             "why": "The reply club players choose most often against 3.Bb5. It is solid and passive: it holds e5 with a pawn and shuts in the f8-bishop. Play 4.d4 at once. It has its own chapter.",
             "line": "d4 exd4 Nxd4",
             "see": "ruylopez#steinitz"},
            {"san": "Bc5", "severity": "playable", "tier": "Structure",
             "name": "Classical (Cordel) Defence",
             "why": "One of the oldest answers there is: Black develops the bishop at f2 and leaves e5 to the knight. Take the centre with 4.c3 and 5.d4, which hits the bishop on the way. It has its own chapter.",
             "line": "c3 d6 d4",
             "see": "ruylopez#classical"},
            {"san": "f5", "severity": "playable", "tier": "Mastery",
             "name": "Schliemann (Jaenisch) Gambit",
             "why": "A genuine gambit and genuinely dangerous if you improvise. Two answers: 4.Nc3! is the critical test, and 4.d3 is the practical one: decline, keep everything defended, and let the hole on e5 and the open a2–g8 diagonal do the arguing. Do not take twice on e5 and hope.",
             "line": "Nc3 fxe4 Nxe4 d5 Nxe5 dxe4 Nxc6 Qg5 Qe2"},
            {"san": "Nd4", "severity": "playable", "tier": "Structure",
             "name": "Bird's Defence",
             "why": "Black offers a trade on d4 to unbalance the pawns before you can build anything. Take: 4.Nxd4 exd4 5.O-O and the pawn on d4 is a long-term target on a file your rook already looks at. Black gets space, you get the better structure.",
             "line": "Nxd4 exd4 O-O Bc5 d3"},
            {"san": "Nge7", "severity": "playable", "tier": "Structure",
             "name": "Cozio Defence",
             "why": "Awkward-looking and perfectly sound: the second knight guards e5 so the first one never has to move. Black is heading for ...g6 and ...Bg7. Play 4.O-O and 5.c3, take the centre with d4 and remember that a knight on e7 is a knight not covering d5.",
             "line": "O-O g6 c3 Bg7 d4"},
        ],

        # ── ply 7 · after 3...a6 — the decision the whole opening turns on ──────
        "e4 e5 Nf3 Nc6 Bb5 a6": [
            {"san": "Ba4", "severity": "playable", "tier": "Foundation",
             "why": "The main road. The bishop keeps the pressure and keeps the option of taking on c6 for a better moment. And it will spend the next twenty moves retreating from b5 to a4 to b3 to c2 to b1, which sounds absurd and is the whole plan.",
             "line": "Nf6 O-O Be7 Re1 b5"},
            {"san": "Bxc6", "severity": "playable", "tier": "Foundation",
             "name": "Exchange Variation",
             "why": "Give up the bishop pair to double Black's c-pawns for the rest of the game. It needs almost no theory, and the plan (trade everything, win the pawn endgame) is one you can explain in a sentence and win with for a decade.",
             "line": "dxc6 O-O f6 d4",
             "see": "ruylopez#exchange"},
            {"san": "Bd3", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The one retreat that has to be wrong: it blocks the d-pawn, so the c3-and-d4 plan that justifies the whole opening no longer exists. Nothing is hanging. You have just spent three moves to reach a worse version of move one. The move that proves it is 4...f5!, striking at the centre while the bishop stands in front of the pawn that would defend it.",
             "line": "f5 c4 Nf6 Qe2"},
        ],

        # ══ STEINITZ DEFENCE (3...d6) ═══════════════════════════════════════════

        # ── ply 8 · after 4.d4 ──────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 d6 d4": [
            {"san": "Bd7", "severity": "playable", "tier": "Foundation",
             "why": "Black keeps the pawn on e5 one more move. 5.Nc3, and after 5...exd4 6.Nxd4 you are back in the chapter. Against 5...Nf6, 6.Bxc6 is the engine's move. If you castle instead, know the Tarrasch Trap: after 6.O-O Be7 7.Re1 O-O? 8.Bxc6 Bxc6 9.dxe5 dxe5 10.Qxd8 Raxd8 11.Nxe5 wins a clean pawn, and 11...Bxe4 12.Nxe4 Nxe4 13.Nd3 only loses more, because the rook pins the knight against the bishop on e7.",
             "line": "Nc3 exd4 Nxd4"},
            {"san": "a6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "A trap set for you. Not 5.Ba4?, which a third of club players choose: 5...b5 6.Bb3 Nxd4 7.Nxd4 exd4 and the pawn is gone, and 8.Qxd4?? c5 is the Noah's Ark Trap, the bishop boxed in by ...c4. Take on c6 with check instead, then on e5, and Black's pawns are in pieces.",
             "line": "Bxc6+ bxc6 dxe5"},
            {"san": "Bg4", "severity": "playable", "tier": "Structure",
             "why": "Black pins the knight that supports d4. 5.Nc3 develops, and after 5...exd4 6.Qxd4 the queen takes back: the pin on f3 no longer matters, because there is nothing left on d4 for the knight to defend.",
             "line": "Nc3 exd4 Qxd4"},
        ],

        # ── ply 12 · after 6.Nc3 ────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 d6 d4 exd4 Nxd4 Bd7 Nc3": [
            {"san": "Nf6", "severity": "playable", "tier": "Structure",
             "why": "Black develops instead of trading. 7.Bxc6, the engine's move: after 7...bxc6 8.Qf3 Black's c-pawns are doubled and the queen covers e4. The masters more often castle first with 7.O-O, and the same doubled pawns usually follow.",
             "line": "Bxc6 bxc6 Qf3"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Black asks the bishop to decide. 7.Nxc6 bxc6 8.Ba4 keeps it on the diagonal, and Black's queenside pawns are split on a6, c6 and c7.",
             "line": "Nxc6 bxc6 Ba4"},
        ],

        # ── ply 16 · after 8.Qxd4 ───────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 d6 d4 exd4 Nxd4 Bd7 Nc3 Nxd4 Bxd7+ Qxd7 Qxd4": [
            {"san": "c5", "severity": "inaccuracy", "tier": "Structure",
             "why": "The pawn pushes your queen back, and it leaves a hole on d5 that no black pawn can ever cover. 9.Qd3, and the knight on c3 is heading for d5.",
             "line": "Qd3"},
        ],

        # ── ply 17 · your own ninth move ────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 d6 d4 exd4 Nxd4 Bd7 Nc3 Nxd4 Bxd7+ Qxd7 Qxd4 Nf6": [
            {"san": "O-O", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The natural move, but the engine rates it more than half a pawn below 9.Bg5. The course castles long: your rook reaches the d-file at once, where Black's pawn on d6 is backward.",
             "line": "Be7 Rd1"},
        ],

        # ══ EXCHANGE VARIATION ══════════════════════════════════════════════════

        # ── ply 8 · which pawn takes back ───────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6": [
            {"san": "bxc6", "severity": "inaccuracy", "tier": "Structure",
             "why": "The other recapture, and the engine rates it about half a pawn worse than 4...dxc6. It keeps a pawn on the d-file, but it gives up the open d-file and the quick development that 4...dxc6 buys, and the c8-bishop has to come out by ...Bb7 or ...d6. Answer 5.d4 at once, and after 5...exd4 6.Qxd4 Qf6 keep the queens on with 7.Qa4: Black's queenside pawns are the target.",
             "line": "d4 exd4 Qxd4 Qf6 Qa4"},
        ],

        # ── ply 9 · your own fifth move in the Exchange ─────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6": [
            {"san": "d4", "severity": "playable", "tier": "Plans",
             "name": "Lasker's move order",
             "why": "Straight into the endgame: 5.d4 exd4 6.Qxd4 Qxd4 7.Nxd4 and the queens are off on move seven with the structure already decided. This is how Lasker beat Capablanca in 1914. Step through that game: it is the clearest lesson in this whole opening.",
             "line": "exd4 Qxd4 Qxd4 Nxd4 Bd6 Nc3",
             "see": "ruylopez#lasker-capablanca"},
            {"san": "Nxe5", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The most common Ruy Lopez mistake there is. 5...Qd4! hits the knight and e4 at once: 6.Nf3 Qxe4+ 7.Qe2 Qxe2+ 8.Kxe2 and the pawn is back, the queens are off, and Black has the two bishops in the endgame you wanted for yourself. You did not lose a piece. You lost the entire point of the variation.",
             "line": "Qd4 Nf3 Qxe4+ Qe2 Qxe2+ Kxe2"},
        ],

        # ── ply 10 · after 5.O-O ────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O": [
            {"san": "Bg4", "severity": "playable", "tier": "Structure",
             "why": "The most testing move: Black pins the knight before you play d4, so that the d4-pawn will be hanging when you do. 6.h3 Bh5 7.d3! A small, patient move. Play d4 only when the pin is gone or the bishop can be won.",
             "line": "h3 Bh5 d3 Qf6 Nbd2"},
            {"san": "Bd6", "severity": "playable", "tier": "Foundation",
             "why": "Natural, and it walks into the break: 6.d4 exd4 7.Qxd4 and every trade brings the pawn endgame you are playing for closer. Black should be defending the majority, not developing into an open centre.",
             "line": "d4 exd4 Qxd4 f6 Be3"},
        ],

        # ══ CLOSED RUY LOPEZ ════════════════════════════════════════════════════

        # ── ply 8 · after 4.Ba4 ─────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4": [
            {"san": "d6", "severity": "playable", "tier": "Structure",
             "name": "Modern Steinitz Defence",
             "why": "Black props up e5 with the pawn and keeps ...b5 in hand. Sound, and it is where the Noah's Ark Trap lives: 5.d4 b5 6.Bb3 Nxd4 7.Nxd4 exd4 8.Qxd4?? c5! 9.Qd5 Be6 10.Qc6+ Bd7 11.Qd5 c4 and the pawns have built a box around your bishop. Play 8.a4 instead, or avoid the whole thing with 5.O-O.",
             "line": "O-O Nf6 Re1 Be7 c3 O-O h3"},
            {"san": "b5", "severity": "playable", "tier": "Foundation",
             "name": "Caro Variation",
             "why": "The second kick, played immediately. The bishop is not trapped and never was: 5.Bb3 and it stands on its best diagonal, one move sooner than in the main line. What Black has really done is commit the queenside before knowing what you are doing with the centre.",
             "line": "Bb3 Nf6 O-O Bc5 c3"},
            {"san": "Bc5", "severity": "playable", "tier": "Structure",
             "why": "The Classical Defence, one move late. Perfectly good. 5.c3 and 6.d4 hit the bishop while you build, so you gain the tempo back and end up with the centre you wanted anyway.",
             "line": "c3 Nf6 d4 Ba7 O-O"},
            {"san": "f5", "severity": "playable", "tier": "Mastery",
             "name": "Deferred Schliemann",
             "why": "The gambit with ...a6 thrown in, and the extra move helps you more than it helps Black. 5.d4! and the centre opens while the black king is still standing on the f-file it just opened.",
             "line": "d4 exd4 e5 Bc5 O-O"},
            {"san": "Nd4", "severity": "inaccuracy", "tier": "Structure",
             "name": "Deferred Bird",
             "why": "Now the trade favours you: 5.Nxd4 exd4 6.d3 and Black's pawn on d4 is a permanent weakness, not a space-gainer, because ...a6 has already been spent on a move that no longer does anything.",
             "line": "Nxd4 exd4 d3 c6 O-O"},
        ],

        # ── ply 9 · your own fifth move ─────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6": [
            {"san": "d3", "severity": "playable", "tier": "Plans",
             "name": "Anderssen Variation",
             "why": "The modern main line at the very top: Carlsen's version. You give up the big centre for a completely safe one and dodge the Marshall Attack, the Open Spanish and about two hundred pages of theory. The knight tour and the h3 move transfer over untouched. Step through the line before you play it.",
             "line": "Bc5 c3 b5 Bb3 d6 O-O",
             "see": "ruylopez#anderssen"},
            {"san": "Nc3", "severity": "playable", "tier": "Structure",
             "name": "Tarrasch Variation",
             "why": "The knight comes out and the c-pawn loses c3 forever. There is no c3–d4 centre, but the Nd5 jump instead. You have just transposed into a Four Knights with an extra pair of tempi, which is a real opening and not a concession.",
             "line": "b5 Bb3 Be7 O-O d6 Nd5",
             "see": "fourknights"},
        ],

        # ── ply 10 · after 5.O-O — Black's big fork in the road ─────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O": [
            {"san": "Nxe4", "severity": "playable", "tier": "Mastery",
             "name": "Open Defence",
             "why": "Black takes the pawn and gives back the quiet life. 6.d4 b5 7.Bb3 d5 8.dxe5 Be6 and the knight on e4 is either a monster or a target for the next twenty moves. Sharp, sound, and a completely different opening from the Closed Ruy. Do not walk into it unprepared.",
             "line": "d4 b5 Bb3 d5 dxe5 Be6 c3",
             "see": "ruylopez#open-spanish"},
            {"san": "b5", "severity": "playable", "tier": "Plans",
             "name": "Arkhangelsk Defence",
             "why": "Black skips ...Be7 and heads for ...Bb7 and ...Bc5, pointing both bishops at your king instead of tucking one behind the pawns. 6.Bb3 and now c3 and d4 come with the extra job of watching the long diagonal.",
             "line": "Bb3 Bc5 a4 Bb7 c3 d6 d4"},
            {"san": "Bc5", "severity": "playable", "tier": "Plans",
             "name": "Møller Defence",
             "why": "The active bishop, aimed at f2, and a genuinely awkward move to meet. 6.c3 is the move. The fork trick from the Berlin chapter does less here: 6.Nxe5 Nxe5 7.d4 b5! 8.dxe5 Nxe4, and the engine calls it level, because the bishop on a4 is hit first. Take the centre, not the pawn.",
             "line": "c3 b5 Bb3 d6 d4"},
            {"san": "d6", "severity": "playable", "tier": "Foundation",
             "why": "The deferred Steinitz. Solid and a shade slow: the c8-bishop is behind its pawn again. 6.Re1 and 7.c3 and you have the standard set-up while Black still has a piece to untangle.",
             "line": "Re1 b5 Bb3 Be7 c3 O-O h3"},
            {"san": "Nd4", "severity": "inaccuracy", "tier": "Structure",
             "why": "The knight leaves e5 hanging to hit f3 and b5 at once, and it does not work here: 6.Nxe5! b5 7.c3 Ne6 8.Bb3 and White is a clean pawn up with the better structure. Count what the knight on c6 was doing before you move it.",
             "line": "Nxe5 b5 c3 Ne6 Bb3"},
        ],

        # ── ply 11 · your own sixth move ────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7": [
            {"san": "d3", "severity": "playable", "tier": "Plans",
             "why": "The quiet Anti-Marshall. You keep every Spanish idea, lose the big centre, and Black's whole Marshall preparation is now worth nothing. At club level this is often the highest-value move in the entire opening.",
             "line": "b5 Bb3 d6 a4 Bd7 c3"},
        ],

        # ── ply 12 · after 6.Re1 — the moment that punishes autopilot ───────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1": [
            {"san": "d6", "severity": "playable", "tier": "Foundation",
             "why": "Solid and a move order you should know: with ...b5 not yet played, 7.Bxc6+ bxc6 8.d4 is a real option for you, because now Black's structure is wrecked without the bishop having to spend a move on a4 first.",
             "line": "c3 O-O h3 b5 Bb3"},
            {"san": "O-O", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The natural move that drops a pawn, because ...b5 was not a luxury: it was the move keeping the bishop off c6. 7.Bxc6! dxc6 8.Nxe5 and the ...Qd4 trick does not work here: the rook on e1 already guards e4, so 8...Qd4 9.Nf3 Qxe4?? 10.Rxe4 simply loses the queen.",
             "line": "Bxc6 dxc6 Nxe5 Nd7 Nf3"},
            {"san": "Nxe4", "severity": "blunder", "tier": "Foundation",
             "why": "Grabbing the pawn one move too late. 7.Rxe4! and the rook is not really hanging: 7...d5 8.Bxc6+! bxc6 9.Rxe5 and White is a piece up, because the in-between check removes the defender before the rook moves. The same capture was fine on move five only because the rook was still on f1.",
             "line": "Rxe4 d5 Bxc6+ bxc6 Rxe5"},
        ],

        # ── ply 14 · after 7.Bb3 — including the Marshall ───────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3": [
            {"san": "O-O", "severity": "playable", "tier": "Mastery",
             "name": "Marshall Attack",
             "why": "The most famous pawn sacrifice in opening theory: 8.c3 d5! 9.exd5 Nxd5 10.Nxe5 Nxe5 11.Rxe5 c6 and Black has given a clean pawn for an attack that has held up for a hundred years. Either learn the defence properly or duck it with 8.a4 or 8.h3, but decide before the game, not at the board.",
             "line": "c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6",
             "see": "ruylopez#marshall"},
            {"san": "Na5", "severity": "inaccuracy", "tier": "Structure",
             "why": "The Chigorin knight, four moves too early. 8.d4! and Black has no ...c5 yet to hold the centre, so the knight on a5 is simply a piece standing on the rim while you take the whole board.",
             "line": "d4 Nxb3 axb3 d6 Nc3"},
            {"san": "d5", "severity": "inaccuracy", "tier": "Structure",
             "why": "The Marshall break without castling first, which is the one detail that makes the Marshall work. 8.exd5 Nxd5 9.Nxe5 Nxe5 10.Rxe5 and with the king still on e8 the attack Black is paying for does not exist.",
             "line": "exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6 Re1"},
        ],

        # ── ply 16 · after 8.c3 ─────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3": [
            {"san": "Na5", "severity": "playable", "tier": "Structure",
             "why": "The Chigorin one move early, before h3. Play 9.Bc2 and then d4. You have transposed, and the tempo you would have spent on h3 is now available for something else. Nothing is lost; note only that ...Bg4 is briefly a real option for Black.",
             "line": "Bc2 c5 d4 Qc7 h3"},
            {"san": "Bg4", "severity": "playable", "tier": "Structure",
             "why": "This is precisely what h3 exists to prevent, and here it is legal, so answer it: 9.h3 Bh5 10.d3 and the bishop on h5 is a target for g2–g4 the moment your king is safe. Black has traded a good piece's future for one tempo of annoyance.",
             "line": "h3 Bh5 d3 O-O Nbd2"},
        ],

        # ── ply 18 · after 9.h3 — the whole family of Closed defences ───────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3": [
            {"san": "Nb8", "severity": "playable", "tier": "Plans",
             "name": "Breyer Variation",
             "why": "The knight goes all the way home so it can come out again to d7, where it defends e5 and supports ...c5 without being hit by anything. It looks like a joke and it is one of the soundest defences in chess. Answer 10.d4 and get on with your own plan.",
             "line": "d4 Nbd7 Bc2 Re8 Nbd2"},
            {"san": "Bb7", "severity": "playable", "tier": "Plans",
             "name": "Zaitsev Variation",
             "why": "Karpov's weapon: the bishop hits e4 immediately and Black keeps the knight flexible. It is the sharpest of the Closed defences and the one where a move-order slip costs you the game. Play 10.d4 Re8 11.Nbd2, and know what you are doing before you allow ...exd4.",
             "line": "d4 Re8 Nbd2 Bf8 a4"},
            {"san": "Nxe4", "severity": "blunder", "tier": "Foundation",
             "why": "Free pawn, wrong move. 10.Rxe4! and there is nothing behind it: the rook simply steps away next move a whole piece up. The e-pawn was defended by the rook the entire time. This is the tenth move, not the fifth.",
             "line": "Rxe4 Na5 Bc2 Bb7 Re1"},
        ],

        # ── ply 22 · after 11.d4 ────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4": [
            {"san": "cxd4", "severity": "playable", "tier": "Plans",
             "why": "Black resolves at once. 12.cxd4 and you have the duo plus the c-file: the structure from the deep dive, three moves early and with Black's knight still offside on a5.",
             "line": "cxd4 exd4 Nxd4 Bd7 Nc3"},
            {"san": "Nc6", "severity": "playable", "tier": "Plans",
             "why": "The knight comes back before the queen has taken c7, which hands you the strongest version of the bind: 12.d5! Na5 13.b3 and Black's pieces have nowhere to go while you take the whole queenside. This is the Karpov treatment, as in the model game.",
             "line": "d5 Na5 b3 g6 Nbd2",
             "see": "ruylopez#karpov-unzicker"},
        ],

        # ── ply 24 · after 12.Nbd2 — the deep dive's crossroads ─────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2": [
            {"san": "Nc6", "severity": "inaccuracy", "tier": "Plans",
             "why": "Unzicker's move against Karpov, and the reason that game is famous. 13.d5! shuts the centre with the black knight on the wrong square: it has to go to d8 and spends the rest of the game trying to get back. Fifty years later this is still the model of how to punish a knight with no squares.",
             "line": "d5 Nd8 a4 Rb8 axb5 axb5 b4",
             "see": "ruylopez#karpov-unzicker"},
        ],

        # ══ BERLIN DEFENCE ══════════════════════════════════════════════════════

        # ── ply 7 · your own fourth move against the Berlin ─────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6": [
            {"san": "d3", "severity": "playable", "tier": "Foundation",
             "name": "Anti-Berlin",
             "why": "The practical answer and a very good one: keep the queens on, keep the tension, and refuse the endgame Black came for. You reach an Italian-flavoured position where the slow plans you already know all apply.",
             "line": "Bc5 c3 O-O O-O d6 h3"},
            {"san": "Nc3", "severity": "playable", "tier": "Structure",
             "why": "The Four Knights. Symmetrical, sound and about a twentieth of the theory. The Mortimer Trap (4.d3 Ne7!? 5.Nxe5?! c6!) does not work here: with the knight on c3 standing on the a5–e1 diagonal, ...Qa5 is no longer check.",
             "line": "Bb4 O-O O-O d3 d6",
             "see": "fourknights"},
        ],

        # ── ply 8 · after 4.O-O ─────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O": [
            {"san": "Bc5", "severity": "playable", "tier": "Structure",
             "why": "Black declines the endgame and puts the bishop on c5, aiming at f2, and it is the club's most common answer to 4.O-O. 5.Nxe5 takes the pawn, and after 5...Nxe5 6.d4 the pawn forks bishop and knight. It has its own chapter.",
             "line": "Nxe5 Nxe5 d4",
             "see": "ruylopez#berlin-bc5"},
            {"san": "a6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "The question to the bishop, one move too late. 5.Bxc6 dxc6 6.Nxe5 takes the pawn on e5, and Black has no good way to win it back: the engine gives White more than a pawn.",
             "line": "Bxc6 dxc6 Nxe5"},
            {"san": "d6", "severity": "playable", "tier": "Foundation",
             "name": "Improved Steinitz",
             "why": "Solid and passive: e5 is defended by a pawn, so nothing is hanging. 5.Re1 and 6.c3 gives you a comfortable space edge and a plan you already know: d4 when everything supports it.",
             "line": "Re1 Be7 c3 a6 Bxc6+ bxc6 d4"},
            {"san": "Ng4", "severity": "inaccuracy", "tier": "Mastery",
             "name": "Fishing Pole",
             "why": "A trap dressed as a move: Black wants 5.h3 h5!? 6.hxg4?? hxg4 and the rook on h8 mates down the open file. So do not take. 5.h3 Nf6 and Black has spent two moves to be a tempo worse. The pole only works if you bite.",
             "line": "h3 Nf6 Bxc6 dxc6 Nxe5"},
            {"san": "Nd4", "severity": "inaccuracy", "tier": "Structure",
             "why": "The Berlin version of Bird's Defence, and here the trade is good for you: 5.Nxd4 exd4 6.e5! and the knight on f6 has to move again while your pawn takes the centre. Then 7.d3, not 7.c3. The pawn on d4 is a weakness Black would love you to trade off, and c3 is the move that helps.",
             "line": "Nxd4 exd4 e5 Nd5 d3"},
        ],

        # ── ply 10 · your own fifth move ────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4": [
            {"san": "Re1", "severity": "playable", "tier": "Plans",
             "why": "The other main move, and the one that keeps queens on: 5...Nd6 6.Nxe5 Be7 7.Bf1 and you regain the pawn with a small, permanent pull. If you like the Berlin structures but not the endgame, this is your line.",
             "line": "Nd6 Nxe5 Be7 Bf1 Nxe5 Rxe5"},
        ],

        # ── ply 12 · after 5.d4 ─────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4": [
            {"san": "Be7", "severity": "playable", "tier": "Structure",
             "why": "Black keeps the queens on and gives back the pawn. 6.Qe2 Nd6 7.Bxc6 bxc6 8.dxe5 Nb7, and Black has a passive knight, doubled pawns and no bishop pair to show for them. This is a worse version of the Berlin endgame for Black.",
             "line": "Qe2 Nd6 Bxc6 bxc6 dxe5 Nb7 Nc3"},
            {"san": "exd4", "severity": "playable", "tier": "Foundation",
             "why": "Taking the other pawn leaves the knight on e4 pinned against the king. 6.Re1 f5 7.Nxd4 Nxd4 8.Qxd4 and every white piece is in play while Black's king is still in the middle and the knight on e4 needs defending. The engine gives White about half a pawn.",
             "line": "Re1 f5 Nxd4 Nxd4 Qxd4"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Kicking the bishop first. 6.Bxc6 dxc6 7.Re1 and you reach the same doubled-pawn structure with the queens still on. It is a reasonable version for both sides, and one Black players choose when they want a game rather than a draw.",
             "line": "Bxc6 dxc6 Re1 Nf6 Nbd2"},
        ],

        # ── ply 18 · after 9.Nc3 ────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3": [
            {"san": "Bd7", "severity": "playable", "tier": "Plans",
             "why": "Kramnik's own treatment, and the one he beat Kasparov's preparation with: the king walks to c8 behind the bishop instead of back to e8. Both plans are sound; this one keeps the h8-rook boxed in a little longer and the king a little safer.",
             "line": "b3 h6 Bb2 Kc8 Rad1",
             "see": "ruylopez#kasparov-kramnik"},
        ],

        # ══ BERLIN, 4...Bc5: THE FORK TRICK ════════════════════════════════════

        # ── ply 9 · your own fifth move against 4...Bc5 ─────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Bc5": [
            {"san": "c3", "severity": "playable", "tier": "Structure",
             "why": "The masters' most common move here, and a good one: 5...O-O 6.d4 and the bishop has to step back to b6. The course plays 5.Nxe5 because the fork that follows wins back the piece with the centre, and the engine rates it a little higher.",
             "line": "O-O d4"},
        ],

        # ── ply 10 · after 5.Nxe5 ───────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Bc5 Nxe5": [
            {"san": "Bxf2+", "severity": "blunder", "tier": "Foundation",
             "why": "A check that looks like a counterattack. 6.Rxf2 Nxe5 7.d4: the pawn hits the knight, and both black knights get chased around the board while your pieces develop. The engine gives White almost four pawns.",
             "line": "Rxf2 Nxe5 d4"},
            {"san": "O-O", "severity": "inaccuracy", "tier": "Structure",
             "why": "Black castles and leaves the knight on c6 to its fate. 6.Bxc6 dxc6 7.d3 and you are a clean pawn up: the fork trick is not needed when Black does not take back.",
             "line": "Bxc6 dxc6 d3"},
            {"san": "Nxe4", "severity": "playable", "tier": "Structure",
             "why": "Black takes back a pawn at once. 6.Qe2 hits the knight on e4, and after 6...Nxe5 7.d4 the pawn forks bishop and knight again. The game opens with both sides a little loose.",
             "line": "Qe2"},
        ],

        # ── ply 12 · after 6.d4 — the fork ──────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Bc5 Nxe5 Nxe5 d4": [
            {"san": "c6", "severity": "playable", "tier": "Structure",
             "why": "The masters' second choice: Black gives the piece back on Black's own terms. 7.dxe5 Nxe4 8.Bd3 d5 9.exd6 Nf6 10.Re1+, and the open e-file and Black's king still in the middle are your edge.",
             "line": "dxe5 Nxe4 Bd3 d5 exd6 Nf6 Re1+"},
            {"san": "Bd6", "severity": "blunder", "tier": "Foundation",
             "why": "The bishop saves itself and leaves the knight to die. 7.dxe5 Bxe5 8.f4, and the bishop is chased off with e4–e5 to follow: Black has given a piece for a pawn.",
             "line": "dxe5 Bxe5 f4"},
            {"san": "Nxe4", "severity": "inaccuracy", "tier": "Structure",
             "why": "Black grabs a second pawn and leaves both pieces hanging. 7.dxc5 takes the bishop, and the knights on e4 and e5 are loose in the middle of the board.",
             "line": "dxc5"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "The masters' usual answer, three games in four: Black kicks the bishop before deciding. 7.Be2, the masters' move: the bishop gets out of the way and the fork is still there.",
             "line": "Be2"},
        ],

        # ── ply 14 · after 7.Qxd4 ───────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Bc5 Nxe5 Nxe5 d4 Bxd4 Qxd4": [
            {"san": "Qe7", "severity": "inaccuracy", "tier": "Structure",
             "why": "Black guards the knight with the queen instead of moving it, and three club players in ten choose it. 8.Nc3 develops, and after 8...Nc6 9.Bxc6 bxc6 10.e5 the knight on f6 has nowhere good to go.",
             "line": "Nc3 Nc6 Bxc6 bxc6 e5"},
        ],

        # ── ply 16 · after 8.Bxc6 ───────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Bc5 Nxe5 Nxe5 d4 Bxd4 Qxd4 Nc6 Bxc6": [
            {"san": "bxc6", "severity": "inaccuracy", "tier": "Foundation",
             "why": "Most club players take with the b-pawn, and it is the worse capture. The d-file stays shut, so the queens stay on, and 9.e5 hits the knight on f6. After 9...Nd5 10.Qg4 your queen hits g7, and the engine gives you almost two pawns.",
             "line": "e5 Nd5 Qg4"},
        ],


        # ══ CLASSICAL DEFENCE (3...Bc5) ═════════════════════════════════════════

        # ── ply 7 · your own fourth move against 3...Bc5 ────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Bc5": [
            {"san": "O-O", "severity": "playable", "tier": "Structure",
             "why": "The masters' most common move here, and a good one. The course plays 4.c3 because it builds the centre with a gain of time on the bishop, and the engine rates it a little higher.",
             "line": "Nd4 Nxd4 Bxd4 c3"},
            {"san": "Nc3", "severity": "playable", "tier": "Structure",
             "why": "The Four Knights' way, and playable: 4...Nf6 is a Four Knights position. It gives up the c3 and d4 centre, and the engine rates it a third of a pawn below 4.c3, so this course plays 4.c3.",
             "line": "Nd4 Nxd4 Bxd4 Ne2",
             "see": "fourknights"},
        ],

        # ── ply 8 · after 4.c3 ──────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Bc5 c3": [
            {"san": "Nf6", "severity": "playable", "tier": "Structure",
             "why": "The masters' move. 5.d4 exd4 6.e5 hits the knight, and the club's most common answer, 6...Ng4?, runs into 7.cxd4: the knight on g4 is out of play and the bishop on c5 is attacked. 6...Nd5 is the sound reply.",
             "line": "d4 exd4 e5 Ng4 cxd4"},
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Black asks the bishop first. 5.Bxc6 dxc6 6.Nxe5 takes the pawn. The club's usual reply, 6...Qf6, runs into 7.d4, which guards the knight and blocks the bishop on c5, and the engine gives White more than two pawns. 6...Qg5 hits the knight and g2 at once, but 7.O-O Qxe5 8.d4 forks queen and bishop, and the pawn stays yours.",
             "line": "Bxc6 dxc6 Nxe5 Qf6 d4"},
            {"san": "Nge7", "severity": "playable", "tier": "Structure",
             "why": "The knight heads for g6 to hold e5. 5.O-O and 6.d4 take the centre anyway.",
             "line": "O-O Ng6 d4"},
        ],

        # ── ply 10 · after 5.d4 ─────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Bc5 c3 d6 d4": [
            {"san": "Bb6", "severity": "blunder", "tier": "Foundation",
             "why": "The bishop steps back and leaves the knight on c6 pinned. 6.d5 hits it, and it cannot move without exposing the king: Black can only defend it, and after 6...Ne7 7.dxc6 Black has given a piece for a pawn.",
             "line": "d5 Ne7 dxc6"},
        ],

        # ── ply 12 · after 6.cxd4 ───────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Bc5 c3 d6 d4 exd4 cxd4": [
            {"san": "Bb6", "severity": "inaccuracy", "tier": "Structure",
             "why": "No check, so no 7.Kf1, but the pin on c6 is still there, and the retreat costs Black more than a pawn. 7.d5 hits the knight, and after 7...a6 8.Ba4 Ba5+ 9.Nbd2 b5 10.dxc6 bxa4 11.Qxa4 you have the better pieces and Black's queenside pawns are in pieces.",
             "line": "d5 a6 Ba4 Ba5+ Nbd2 b5 dxc6 bxa4 Qxa4"},
        ],

        # ── ply 14 · after 7.Kf1 ────────────────────────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 Bc5 c3 d6 d4 exd4 cxd4 Bb4+ Kf1": [
            {"san": "a6", "severity": "playable", "tier": "Structure",
             "why": "Black asks the bishop first, one club player in four. 8.Bxc6+ bxc6 9.Qa4 and the bishop on b4 is attacked with no knight left to defend it.",
             "line": "Bxc6+ bxc6 Qa4"},
        ],

        # ══ ANDERSSEN VARIATION (5.d3) ══════════════════════════════════════════

        # ── ply 9 · after 5.d3 — and the trap that only exists here ─────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 d3": [
            {"san": "d6", "severity": "playable", "tier": "Foundation",
             "why": "The other half of Black's practice, and it usually means the fianchetto: 6.c3 g6 7.O-O Bg7 and Black's bishop takes the long diagonal instead of e7. Nothing changes for you: the tour and h3 are the plan whichever square that bishop picks.",
             "line": "c3 g6 O-O Bg7 h3"},
            {"san": "Bc5", "severity": "playable", "tier": "Structure",
             "why": "The active square, and the one that makes ...O-O quick. 6.O-O b5 7.Bb3 and you are back in the same slow game. Note the one thing that does not work: 6.Bxc6 dxc6 7.Nxe5?! Qd4! and the fork on e5 and e4 wins the pawn straight back. It is the same trick as on move five.",
             "line": "O-O b5 Bb3 d6 c3"},
            {"san": "Nxe4", "severity": "blunder", "tier": "Foundation",
             "why": "The move the whole variation is designed to punish, and club players walk into it from memory: after 5.O-O the same capture is a real line, because the rook and d2–d4 win the pawn back. Here the pawn is defended by a pawn. 6.dxe4 and you are a piece up for nothing.",
             "line": "dxe4"},
        ],

        # ══ OPEN SPANISH ════════════════════════════════════════════════════════

        # ── ply 11 · after 6.d4 — including the Riga ────────────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4": [
            {"san": "exd4", "severity": "inaccuracy", "tier": "Structure",
             "name": "Riga Variation",
             "why": "Black takes the second pawn and leaves the knight on e4 to be pinned. 7.Re1! is the whole answer: 7...d5 8.Nxd4 and every piece you own is developed at a target while Black's king is still in the middle.",
             "line": "Re1 d5 Nxd4 Bd6 Nxc6"},
        ],

        # ── ply 17 · after 9.c3 — Black's two main set-ups ──────────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3": [
            {"san": "Be7", "severity": "playable", "tier": "Mastery",
             "name": "Classical (Keres) Defence",
             "why": "The solid half of the Open Spanish, a little less popular than 9...Bc5: the bishop tucks in behind the pawn and Black plays ...f5 and ...Qd7 instead of hunting f2. 10.Nbd2 O-O 11.Bc2 f5 12.Nb3 Qd7 is the tabiya, and the masters split between 13.Nbd4 and 13.Nfd4.",
             "line": "Nbd2 O-O Bc2 f5 Nb3 Qd7 Nfd4"},
        ],

        # ── ply 21 · after 11.Bc2 — the Dilworth and the rest ───────────────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3 Bc5 Nbd2 O-O Bc2": [
            {"san": "Nxf2", "severity": "playable", "tier": "Mastery",
             "name": "Dilworth Attack",
             "why": "The most-played move in the position, two master games in three, and it is a real sacrifice rather than a trap: 12.Rxf2 f6 13.exf6 Bxf2+ 14.Kxf2 Qxf6 leaves Black two pieces down for a rook and two pawns, with the whole board open and your king on f2. The engine rates it level, and so do the results: White 22%, Black 20%, the rest drawn. 15.Nf1 is the move, and know it before you allow this.",
             "line": "Rxf2 f6 exf6 Bxf2+ Kxf2 Qxf6 Nf1"},
        ],

        # ══ MARSHALL ATTACK ═════════════════════════════════════════════════════

        # ── ply 14 · after 7...O-O — where you decide to allow it or not ────────
        "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O": [
            {"san": "a4", "severity": "playable", "tier": "Mastery",
             "name": "Anti-Marshall",
             "why": "The Anti-Marshall that asks about b5 before ...d5 can ever be played, and a good opening in its own right. Masters answer 8...b4 or 8...Bb7, and after 8...Bb7 9.d3 d6 you have a small, safe centre with every Ruy Lopez idea intact. A fifth of master games here choose it, and White scores 55% with it against 51% once the Marshall's 8...d5 is on the board.",
             "line": "Bb7 d3 d6 c3"},
            {"san": "h3", "severity": "playable", "tier": "Mastery",
             "why": "The other Anti-Marshall. Masters answer 8...Bb7 three times in four, and 9.d3 keeps the e4-pawn defended by a pawn, so ...d5 no longer costs Black anything and the gambit is gone. 8...d6 9.c3 is the Closed main line with the Marshall skipped.",
             "line": "Bb7 d3 d6 a4"},
        ],
    },
    "games": [
        {
            "id": 'karpov-unzicker-1974',
            "name": "Karpov vs Unzicker, Nice Olympiad 1974: the squeeze",
            "tier": 'Plans',
            "note": "The model Closed Ruy Lopez, and it starts from the exact position you have just stepped through. Unzicker played 12...Nc6 instead of the deep dive's 12...cxd4, Karpov answered 13.d5! and Black's pieces never got another square. Forty-four moves, no tactics, no counterplay.",
            "moves": (
                'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 '
                'd4 Qc7 Nbd2 Nc6 d5 Nd8 a4 Rb8 axb5 axb5 b4 Nb7 Nf1 Bd7 Be3 Ra8 Qd2 Rfc8 Bd3 g6 '
                'Ng3 Bf8 Ra2 c4 Bb1 Qd8 Ba7 Ne8 Bc2 Nc7 Rea1 Qe7 Bb1 Be8 Ne2 Nd8 Nh2 Bg7 f4 f6 '
                'f5 g5 Bc2 Bf7 Ng3 Nb7 Bd1 h6 Bh5 Qe8 Qd1 Nd8 Ra3 Kf8 R1a2 Kg8 Ng4 Kf8 Ne3 Kg8 '
                'Bxf7+ Nxf7 Qh5 Nd8 Qg6 Kh8 Nh5'
            ),
            "notes": {
                24: "Unzicker brings the knight back before the centre is settled. A normal-looking move, and the losing one. The deep dive's 12...cxd4 keeps the position fluid; this hands White the choice.",
                25: "13.d5! The centre is closed and the game is decided: from here White plays on the queenside first and the kingside second, and Black's knight on d8 needs four moves to reach anywhere useful.",
                27: "a4. The pawns point at the queenside, so that is where the play is. Every single one of White's moves for the next fifteen is preparation.",
                31: "b4 fixes the queenside for good. Black now has no pawn break at all: ...c4 gives up d4, ...f5 opens the file toward Black's own king.",
                33: "The knight tour begins, the same Nf1–g3 as always. Karpov has a completely closed position and is still bringing pieces to their best squares.",
                44: "Unzicker releases the tension himself. It frees d4 for White's pieces and, more importantly, it is the last time Black's queenside pawns move all game.",
                47: "24.Ba7!! is the move the game is famous for. The bishop steps into a corner it can never be attacked in, and Black's rooks are shut out of the a-file forever. A piece that cannot be challenged is worth more than a piece that is active.",
                51: "Both rooks double behind the bishop. White has four pieces on the queenside and Black cannot bring a single one to meet them.",
                59: "Only now, on move thirty, does the kingside attack start. Black's pieces are all on the wrong side of the board and there is no route back.",
                61: "f5 fixes the kingside too. Black is now in zugzwang-in-slow-motion: every piece has one square, and the king shuffles because there is nothing else to do.",
                69: "The bishop takes the diagonal toward f7. Notice the pattern of the whole game: nothing is ever exchanged unless the trade improves White's worst piece.",
                81: "The first capture since move fifteen, and it wins on the spot: f7 was the only square holding Black's position together.",
                85: "43.Qg6 and Unzicker resigned after 44.Nh5. The queen cannot be taken (44...Qxg6 45.fxg6 and the passed pawn on g6 decides it), and the knight lands on f6 next. Karpov sacrificed nothing all game and never gave Black a single move worth playing.",
            },
        },
        {
            "id": 'lasker-capablanca-1914',
            "name": "Lasker vs Capablanca, St Petersburg 1914: the Exchange plan",
            "tier": 'Structure',
            "note": "The most famous Exchange Variation ever played. Lasker chose the line everyone calls drawish against Capablanca and won it with a plan you can copy: queens off, the kingside pawns forward, a knight on e6. Watch how 12.f5! decides a game where nothing is hanging.",
            "moves": (
                'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4 Nxd4 Bd6 Nc3 Ne7 O-O O-O f4 Re8 '
                'Nb3 f6 f5 b6 Bf4 Bb7 Bxd6 cxd6 Nd4 Rad8 Ne6 Rd7 Rad1 Nc8 Rf2 b5 Rfd2 Rde7 b4 Kf7 '
                'a3 Ba8 Kf2 Ra7 g4 h6 Rd3 a5 h4 axb4 axb4 Rae7 Kf3 Rg8 Kf4 g6 Rg3 g5+ Kf3 Nb6 '
                'hxg5 hxg5 Rh3 Rd7 Kg3 Ke8 Rdh1 Bb7 e5 dxe5 Ne4 Nd5 N6c5 Bc8 Nxd7 Bxd7 Rh7 Rf8 '
                'Ra1 Kd8 Ra8+ Bc8 Nc5'
            ),
            "notes": {
                9: "5.d4, and the queens come off on move six with the structure already decided. This is the plain version of the Exchange: no attack, no tricks, just a better pawn structure for the next forty moves.",
                19: "10.f4 starts the majority rolling. In this structure the kingside pawns are the plan, not a pawn storm. They advance to make a passed pawn thirty moves from now.",
                23: "12.f5! The move the game is remembered for. It gives up e5 for good and takes e6 for good, and e6 is the square Black's pieces need. Lasker traded a square he could not use for one Capablanca could not live without.",
                27: "Trading the dark-squared bishops: Black's pair was the only compensation for the doubled pawns, so one of them has to go.",
                31: "The knight lands on e6, the hole f5 created. No black pawn can ever drive it away, and it cuts Black's position in half.",
                39: "b4 clamps the queenside. Black's four pawns there now cannot produce a passer, which is the entire point of the structure White chose on move four.",
                43: "The king walks up the board. With no queens on, this is not risky. It is the strongest piece on the board joining the attack for free.",
                55: "The king stands on f4 on move twenty-eight with all four rooks still on the board. That is not bravado: the majority is about to advance and the king is the piece that escorts it.",
                69: "35.e5! The break, at the exact moment every piece supports it. Black's position falls apart in four moves.",
                71: "Ne4 and Black cannot stop both knights arriving. The knight on c5 and the rook on h7 finish it.",
                83: "42.Nc5 and Capablanca resigned. The rook on a8 pins the bishop to the king, and the knight is coming to b7 with check.",
            },
        },
        {
            "id": 'kasparov-kramnik-2000',
            "name": "Kasparov vs Kramnik, London 2000 (game 1): the Berlin Wall arrives",
            "tier": 'Mastery',
            "note": "The first game of the world championship match, and the moment the Berlin came back. Kasparov had prepared for everything except a defence that trades queens on move eight and asks him to prove something. He could not, and lost the title without winning a game.",
            "moves": (
                'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Bd7 b3 h6 '
                'Bb2 Kc8 h3 b6 Rad1 Ne7 Ne2 Ng6 Ne1 h5 Nd3 c5 c4 a5 a4 h4 Nc3 Be6 Nd5 Kb7 '
                'Ne3 Rh5 Bc3 Re8 Rd2 Kc8 f4 Ne7 Nf2 Nf5'
            ),
            "notes": {
                16: "Eight moves in and the queens are gone. Black cannot castle and does not care: there is nothing left to attack the king with.",
                18: "Kramnik's move order: the bishop comes out first and the king will walk to c8, tucked behind it. The 9...Ke8 plan from the main line is equally good; this one keeps the king further from the open files.",
                22: "The king reaches safety by hand. It took three moves and no piece was ever in danger, which is the Berlin's whole argument.",
                26: "The knight sets off for g6, where it hits e5 and h4 and covers f4. Every black piece in this game has exactly one good square and finds it.",
                29: "Kasparov re-routes too, Ne1–d3 to hold e5 and hit c5. Both sides are manoeuvring; neither has a single threat on the board.",
                30: "...h5, and ...h4 next: space on the side where Black's pawns are healthy. Slow, permanent, and the kind of gain that decides queenless positions.",
                35: "c4 and a4 stake out the queenside. White has more space and the better structure; Black has two bishops and no weaknesses. That is the whole match in one position.",
                39: "The knight arrives on d5. It looks magnificent and does nothing. There is no attack behind it, and Black simply covers everything.",
                42: "Kramnik puts the rook on h5, the file his own pawn opened. Every piece has come out through the eye of a needle.",
                47: "24.f4 finally makes a pawn move on the kingside, and it changes nothing: 24...Ne7 covers d5 and f5 at once. Draw agreed after Black's twenty-fifth. Kasparov never solved this problem in the whole match.",
            },
        },
    ],
    "progression": {
        "arc": "The Ruy is a five-year opening. You will keep finding new layers in it, which is exactly why every world champion has played it.",
        "stages": [
            {
                "tier": "Foundation",
                "when": "Weeks one to three",
                "goal": "Survive the first ten moves and understand why the bishop goes to b5.",
                "learn": [
                    "The Morphy main line: 3...a6 4.Ba4 Nf6 5.O-O Be7 6.Re1 b5 7.Bb3 d6 8.c3 O-O 9.h3. Memorise it as one unit.",
                    "Why 5.O-O ignores the e4-pawn: after 5...Nxe4 6.d4 the pawn always comes back.",
                    "The Exchange Variation 4.Bxc6 as your safety net. It is fully playable and needs almost no theory.",
                    "Two answers club players meet you with often, 3...d6 and 3...Bc5: d4 at once, the pin on c6, and 7.Kf1 against the check on b4.",
                ],
                "drill": "Play the Exchange Variation for a month. It teaches you the structure without the memorisation, and you will win endgames.",
                "mistake": "Playing 5.Nxe5 after 4.Bxc6 dxc6. It loses the pawn straight back to 5...Qd4, and it is the move club players choose most in that position.",
                "ready": "You can reach move nine of the Closed Ruy from memory and you have won a game with the Exchange endgame plan.",
            },
            {
                "tier": "Structure",
                "when": "Months one to three",
                "goal": "Understand the two centres: the tense one and the closed one.",
                "learn": [
                    "After c3 and d4, the three ways the centre can resolve: d5 (closed, play on the wings), dxe5 (open, piece play), or keeping the tension (usually best).",
                    "Black's queenside pawns on a6 and b5, and the a2–a4 push that undermines them.",
                    "Why the h3 move is played in almost every line: it stops ...Bg4, which would undermine the defence of d4.",
                ],
                "drill": "Set up the position after 11.d4 in the Chigorin and play it out against an engine ten times from both sides. Note what changes when White plays d5.",
                "mistake": "Releasing the central tension because it feels uncomfortable. Whoever resolves the tension first usually helps the other side.",
                "ready": "You can explain what changes about both sides' plans the moment White plays d5.",
            },
            {
                "tier": "Plans",
                "when": "Months three to nine",
                "goal": "Learn the manoeuvres that make the Ruy the Ruy.",
                "learn": [
                    "The Spanish knight tour Nb1–d2–f1–g3 (or e3), the model for slow attacking build-ups in every opening.",
                    "Black's counterplans: the Chigorin ...Na5, the Breyer ...Nb8–d7, the Zaitsev ...Bb7 and ...Re8.",
                    "The a4 break and when to take on b5 versus when to leave the tension.",
                    "The Anderssen 5.d3: the same plans with a small centre, and the reason it is the fashionable move today: it takes Black's whole book off the board.",
                ],
                "drill": "Play twenty games reaching the Closed tabiya and write one sentence after each about where your pieces belonged.",
                "mistake": "Rushing the kingside attack. In the Ruy the attack arrives around move twenty-five, not move fifteen.",
                "ready": "You can name the square each of your eight pieces wants without looking at a book.",
            },
            {
                "tier": "Mastery",
                "when": "Year two and beyond",
                "goal": "Handle the theoretical branches and the endgames the Ruy produces.",
                "learn": [
                    "The Berlin Defence and its endgame. You will face it, and knowing how to press without queens is a genuine skill.",
                    "The Marshall Attack and your chosen Anti-Marshall (8.a4 or 8.h3), because Black gets a free pawn sacrifice otherwise.",
                    "The Open Spanish 5...Nxe4, where Black's knight lives in your position for twenty moves and your pawn on e5 is the reason you are still better.",
                    "The Noah's Ark Trap and the whole family of positions where the b3-bishop gets short of squares.",
                ],
                "drill": "Study ten Berlin endgames move by move. It is the least glamorous and most valuable study you will do this year.",
                "mistake": "Avoiding the Berlin by playing something else. Learn to play against it. The small edge is real.",
                "ready": "You are comfortable in a queenless middlegame with a small structural plus.",
            },
        ],
        "study": "Fischer and Karpov for the classical treatment, Kasparov for the attacking version, Carlsen for the modern grind. Kramnik–Kasparov, London 2000 is the match that made the Berlin Wall famous.",
        "next": "Add a second line against the Berlin, then start studying the Ruy's cousin structures (the Italian with d4 and the Scotch) so you can transpose when it suits you.",
    },
}
