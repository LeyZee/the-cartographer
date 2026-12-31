// Words.cs - everything the setup says, in English and in French. {0} is filled by the program.
using System.Collections.Generic;
using System.Globalization;

namespace Cartographer
{
    static class Words
    {
        public static string Language = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "fr" ? "fr" : "en";

        public static string Of(string key) { return In(Language, key); }

        public static string In(string language, string key) { return All[key][language == "fr" ? 1 : 0].Replace('\'', '\u2019'); }

        /// <summary>The titles are drawn with a pen: their outlines are in titles.txt, made by build.mjs. These keys are the titles.</summary>
        public static readonly string[] Titles = { "t_name", "t_draw", "t_ready", "t_update", "t_new", "t_remove", "t_gone", "t_stop", "t_start", "t_options", "t_licence", "t_back" };

        static readonly Dictionary<string, string[]> All = new Dictionary<string, string[]> {
            { "t_name", new[] { "The Cartographer", "The Cartographer" } },
            { "t_draw", new[] { "Drawing\nthe first map", "La premi\u00e8re carte\nse dessine" } },
            { "t_ready", new[] { "Ready to draw", "\u00c0 toi de dessiner" } },
            { "t_update", new[] { "Taking\nthe new version", "La nouvelle version\ns'installe" } },
            { "t_new", new[] { "A new version", "Une nouvelle version" } },
            { "t_remove", new[] { "Remove it?", "Le retirer ?" } },
            { "t_gone", new[] { "It is gone", "C'est retir\u00e9" } },
            { "t_stop", new[] { "It stopped", "\u00c7a s'est arr\u00eat\u00e9" } },
            { "t_start", new[] { "Unrolling\nthe map", "La carte\nse d\u00e9roule" } },
            { "t_options", new[] { "The Cartographer", "The Cartographer" } },
            { "t_licence", new[] { "The licence", "La licence" } },
            { "t_back", new[] { "The former\nversion is back", "L'ancienne version\nest revenue" } },

            { "what", new[] { "Draw campaign maps for\nTotal War: WARHAMMER III.", "Dessine des cartes de campagne pour\nTotal War: WARHAMMER III." } },
            { "where", new[] { "Nothing else to install. It goes into your own user folder, so Windows asks for no administrator.", "Rien d'autre \u00e0 installer. Il va dans ton dossier personnel : Windows ne demande pas d'administrateur." } },
            { "goes", new[] { "It goes into {0}", "Il va dans {0}" } },
            { "change", new[] { "Change\u00a0the\u00a0folder", "Changer\u00a0de\u00a0dossier" } },
            { "pick", new[] { "Where should The Cartographer go?", "O\u00f9 installer The Cartographer ?" } },
            { "install", new[] { "Install", "Installer" } },
            { "take", new[] { "Update to {0}", "Passer \u00e0 la {0}" } },
            { "again", new[] { "Install again", "R\u00e9installer" } },
            { "have", new[] { "Version {0} is on this computer. Your maps and your settings stay as they are.", "La version {0} est sur cet ordinateur. Tes cartes et tes r\u00e9glages ne bougent pas." } },
            { "other", new[] { "Fran\u00e7ais", "English" } },
            { "licence", new[] { "Licence", "Licence" } },
            { "back", new[] { "Back", "Retour" } },
            { "close", new[] { "Close", "Fermer" } },

            { "s0", new[] { "The drawing table", "La table \u00e0 dessin" } },
            { "s1", new[] { "Pens and inks: Node.js and Python", "Les plumes et les encres : Node.js et Python" } },
            { "s2", new[] { "A first try of the tools", "Un premier essai des outils" } },
            { "s3", new[] { "A shortcut in the Start menu", "Un raccourci dans le menu D\u00e9marrer" } },
            { "stop", new[] { "Stop", "Arr\u00eater" } },
            { "nothing", new[] { "Stopping leaves nothing behind.", "Arr\u00eater ne laisse rien derri\u00e8re." } },
            { "closeit", new[] { "The Cartographer is open. Close its window, and any AI that works with it: the setup goes on by itself.", "The Cartographer est ouvert. Ferme sa fen\u00eatre, et l'IA qui travaille avec : l'installation continue toute seule." } },

            { "game", new[] { "WARHAMMER III is on this computer", "WARHAMMER III est sur cet ordinateur" } },
            { "nogame", new[] { "WARHAMMER III was not found", "WARHAMMER III n'a pas \u00e9t\u00e9 trouv\u00e9" } },
            { "nogame2", new[] { "You can draw without it. With the game, its trees, towns and mountains come onto your map.", "Tu peux dessiner sans lui. Avec le jeu, ses arbres, ses villes et ses montagnes viennent sur ta carte." } },
            { "kit", new[] { "The Assembly Kit is here too", "L'Assembly Kit est l\u00e0 aussi" } },
            { "nokit", new[] { "The Assembly Kit is not here yet", "L'Assembly Kit n'est pas encore l\u00e0" } },
            { "nokit2", new[] { "You will need it the day you take your map into the game. It is free, on Steam.", "Il te le faudra le jour o\u00f9 tu mettras ta carte dans le jeu. Il est gratuit, sur Steam." } },
            { "updates", new[] { "Keep it up to date", "Le garder \u00e0 jour" } },
            { "updates2", new[] { "Every few hours it asks github.com for the last version. It sends nothing about you.", "Toutes les quelques heures, il demande \u00e0 github.com la derni\u00e8re version. Il n'envoie rien sur toi." } },
            { "desktop", new[] { "A shortcut on my desktop too", "Un raccourci sur mon bureau aussi" } },
            { "open", new[] { "Close The Cartographer first, and any AI that works with it. Nothing was removed.", "Ferme d'abord The Cartographer, et l'IA qui travaille avec. Rien n'a \u00e9t\u00e9 retir\u00e9." } },
            { "openit", new[] { "Open The Cartographer", "Ouvrir The Cartographer" } },
            { "later", new[] { "Later", "Plus tard" } },

            { "stays", new[] { "Your maps stay where they are, in your Documents, in the folder Cartographer Maps.", "Tes cartes restent o\u00f9 elles sont, dans tes Documents, dossier Cartographer Maps." } },
            { "leaves", new[] { "The program, its shortcuts and its settings go. It never wrote anything in the folders of the game.", "Le programme, ses raccourcis et ses r\u00e9glages partent. Il n'a jamais rien \u00e9crit dans les dossiers du jeu." } },
            { "leaves2", new[] { "The program and its shortcuts go. {0} more maps are kept in {1}: they stay too.", "Le programme et ses raccourcis partent. {0} autres cartes sont gard\u00e9es dans {1} : elles restent aussi." } },
            { "remove", new[] { "Remove", "Retirer" } },
            { "keep", new[] { "Keep it", "Le garder" } },
            { "bye", new[] { "Your maps are still yours. Install it again one day, and they open as you left them.", "Tes cartes sont toujours \u00e0 toi. R\u00e9installe-le un jour : elles s'ouvriront comme tu les as laiss\u00e9es." } },
            { "removeit", new[] { "Remove it", "Le retirer" } },
            { "version", new[] { "Version {0}", "Version {0}" } },

            { "wait", new[] { "The first start draws an example map. It takes a few seconds.", "Le premier lancement dessine une carte d'exemple. Cela prend quelques secondes." } },
            { "fresh", new[] { "This is version {0}. Your maps are not touched.", "Voici la version {0}. Tes cartes ne bougent pas." } },
            { "went", new[] { "Version {0} did not start on this computer, so nothing changed for you. You can draw.", "La version {0} n'a pas d\u00e9marr\u00e9 sur cet ordinateur : rien ne change pour toi, tu peux dessiner." } },
            { "nostart", new[] { "The Cartographer did not start. This is what it says:", "The Cartographer n'a pas d\u00e9marr\u00e9. Voici ce qu'il dit :" } },
            { "copy", new[] { "Copy the message", "Copier le message" } },
            { "copied", new[] { "Copied", "Copi\u00e9" } },
            { "tell", new[] { "Tell us", "Nous le dire" } },
            { "retry", new[] { "Try again", "R\u00e9essayer" } },
            { "asbefore", new[] { "Your computer is as it was before.", "Ton ordinateur est comme avant." } },

            { "full", new[] { "The disk {0} is too full: The Cartographer needs {1} MB, and {2} MB are free. Make some room, or choose another folder.", "Le disque {0} est trop plein : The Cartographer demande {1} Mo, il en reste {2}. Fais de la place, ou choisis un autre dossier." } },
            { "fullnow", new[] { "The disk {0} filled up on the way. Make some room, then try again.", "Le disque {0} s'est rempli en route. Fais de la place, puis r\u00e9essaie." } },
            { "held", new[] { "Another program holds a file, often an antivirus. Wait a moment, then try again. Windows says: {0}", "Un autre programme tient un fichier, souvent un antivirus. Attends un instant, puis r\u00e9essaie. Windows dit : {0}" } },
            { "blocked", new[] { "Windows or an antivirus stopped {0}, one of the two engines of the program. Allow it there, then try again.", "Windows ou un antivirus a arr\u00eat\u00e9 {0}, l'un des deux moteurs du programme. Autorise-le, puis r\u00e9essaie." } },
            { "broken", new[] { "This file is not whole: the download was cut. Download the setup again.", "Ce fichier n'est pas entier : le t\u00e9l\u00e9chargement a \u00e9t\u00e9 coup\u00e9. T\u00e9l\u00e9charge \u00e0 nouveau l'installeur." } },
            { "nofolder", new[] { "Choose a folder on a disk of this computer, not the disk itself.", "Choisis un dossier sur un disque de cet ordinateur, pas le disque lui-m\u00eame." } },
            { "toolong", new[] { "This path is too long for Windows: choose a shorter one.", "Ce chemin est trop long pour Windows : choisis-en un plus court." } },
            { "kept", new[] { "Windows keeps this folder for programs installed by an administrator. Choose another place.", "Windows garde ce dossier pour les programmes install\u00e9s par un administrateur. Choisis un autre endroit." } },
            { "notempty", new[] { "This folder already holds something else. Choose an empty one, or a new name.", "Ce dossier contient d\u00e9j\u00e0 autre chose. Choisis-en un vide, ou un nouveau nom." } },
            { "nodisk", new[] { "The disk {0} does not answer. Choose another place.", "Le disque {0} ne r\u00e9pond pas. Choisis un autre endroit." } },
            { "notours", new[] { "The Cartographer is not in this folder. Nothing was removed.", "The Cartographer n'est pas dans ce dossier. Rien n'a \u00e9t\u00e9 retir\u00e9." } },
            { "strange", new[] { "Something unexpected happened: {0}", "Il s'est pass\u00e9 quelque chose d'impr\u00e9vu : {0}" } }
        };
    }
}
