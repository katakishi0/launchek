from __future__ import annotations

import os
import subprocess
import sys
import uuid
from pathlib import Path
from typing import Any, Callable

from PySide6.QtCore import QObject, QRunnable, Qt, QThreadPool, Signal, Slot, QUrl
from PySide6.QtGui import QColor, QDesktopServices, QPainter, QPen
from PySide6.QtWidgets import (
    QApplication,
    QCheckBox,
    QComboBox,
    QFileDialog,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QPlainTextEdit,
    QScrollArea,
    QSizePolicy,
    QSpacerItem,
    QSplitter,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from . import core


class WorkerSignals(QObject):
    finished = Signal(object, object, object)


class Worker(QRunnable):
    def __init__(self, fn: Callable[[], Any]):
        super().__init__()
        self.fn = fn
        self.task_id = os.urandom(12).hex()
        self.signals = WorkerSignals()

    def run(self) -> None:
        try:
            result, error = self.fn(), None
        except Exception as exc:  # surfaced in the status area, not swallowed
            result, error = None, exc
        try:
            self.signals.finished.emit(self.task_id, result, error)
        except RuntimeError:
            # The window may close while a network operation is still running.
            # Its Qt signal object is then gone, so there is no receiver to notify.
            pass


class BrandMark(QWidget):
    def __init__(self, size: int = 42, parent: QWidget | None = None):
        super().__init__(parent)
        self.setFixedSize(size, size)

    def paintEvent(self, _event) -> None:
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        box = self.rect().adjusted(1, 1, -1, -1)
        painter.setPen(QPen(QColor("#37bee8"), 1.5))
        painter.setBrush(QColor("#122b40"))
        painter.drawRoundedRect(box, 10, 10)
        painter.setPen(QPen(QColor("#83e6ff"), 2.7, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
        x, y, w, h = box.x(), box.y(), box.width(), box.height()
        painter.drawLine(x + int(w * .27), y + int(h * .27), x + int(w * .48), y + int(h * .73))
        painter.drawLine(x + int(w * .48), y + int(h * .73), x + int(w * .62), y + int(h * .27))
        painter.drawLine(x + int(w * .66), y + int(h * .27), x + int(w * .66), y + int(h * .73))
        painter.drawLine(x + int(w * .66), y + int(h * .51), x + int(w * .82), y + int(h * .29))
        painter.drawLine(x + int(w * .66), y + int(h * .51), x + int(w * .82), y + int(h * .71))


class PlainTextLabel(QLabel):
    """A QLabel that never interprets API or user-provided strings as rich text."""

    def __init__(self, text: str = "", parent: QWidget | None = None):
        super().__init__(text, parent)
        self.setTextFormat(Qt.TextFormat.PlainText)


class MainWindow(QMainWindow):
    WINDOW_TITLE = "VKxd Launcher — Python nativo"

    def __init__(self):
        super().__init__()
        self.setWindowTitle(self.WINDOW_TITLE)
        self.setMinimumSize(960, 680)
        self.resize(1320, 850)
        self.data_dir = core.data_directory()
        self.store_path = self.data_dir / "library.json"
        self.backup_root = self.data_dir / "installs"
        self.store = core.load_store(self.store_path)
        self.current_page = "home"
        self.selected_game_id: str | None = None
        self.sort_alpha = False
        self.releases: list[dict[str, Any]] = []
        self.thread_pool = QThreadPool.globalInstance()
        self._workers: set[Worker] = set()
        self._callbacks: dict[str, Callable[[Any, Exception | None], None]] = {}
        self._active_operation_game_id: str | None = None
        self._build_ui()
        self._apply_theme()
        self._refresh_all()
        self._check_updates(silent=True)

    def _build_ui(self) -> None:
        root = QWidget()
        root.setObjectName("root")
        root_layout = QHBoxLayout(root)
        root_layout.setContentsMargins(0, 0, 0, 0)
        root_layout.setSpacing(0)
        self.setCentralWidget(root)

        sidebar = QFrame()
        sidebar.setObjectName("sidebar")
        sidebar.setFixedWidth(220)
        side = QVBoxLayout(sidebar)
        side.setContentsMargins(16, 23, 16, 16)
        side.setSpacing(7)
        brand_row = QHBoxLayout()
        brand_row.addWidget(BrandMark(42))
        brand_text = QVBoxLayout()
        name = PlainTextLabel("VKxd")
        name.setObjectName("brandName")
        sub = PlainTextLabel("LAUNCHER · PYTHON")
        sub.setObjectName("brandSub")
        brand_text.addWidget(name)
        brand_text.addWidget(sub)
        brand_row.addLayout(brand_text)
        side.addLayout(brand_row)
        side.addSpacing(22)
        menu_label = PlainTextLabel("MENU")
        menu_label.setObjectName("eyebrow")
        side.addWidget(menu_label)
        self.nav_buttons: dict[str, QPushButton] = {}
        for key, label in [
            ("home", "⌂   Início"),
            ("library", "▦   Biblioteca"),
            ("favorites", "☆   Favoritos"),
            ("history", "◷   Histórico"),
            ("catalog", "▣   Catálogo DXVK"),
            ("system", "◉   Meu sistema"),
            ("about", "ⓘ   Sobre"),
        ]:
            button = QPushButton(label)
            button.setObjectName("navButton")
            button.setCursor(Qt.CursorShape.PointingHandCursor)
            button.clicked.connect(lambda _checked=False, page=key: self._set_page(page))
            self.nav_buttons[key] = button
            side.addWidget(button)
        side.addItem(QSpacerItem(1, 1, QSizePolicy.Policy.Minimum, QSizePolicy.Policy.Expanding))
        disclaimer = PlainTextLabel("Aplicação de DLLs é explícita e confirmada. Anti-cheat pode bloquear ou banir.")
        disclaimer.setWordWrap(True)
        disclaimer.setObjectName("sideNotice")
        side.addWidget(disclaimer)
        root_layout.addWidget(sidebar)

        right = QWidget()
        right_layout = QVBoxLayout(right)
        right_layout.setContentsMargins(0, 0, 0, 0)
        right_layout.setSpacing(0)
        header = QFrame()
        header.setObjectName("topbar")
        header_layout = QHBoxLayout(header)
        header_layout.setContentsMargins(26, 13, 26, 13)
        self.page_heading = PlainTextLabel("Início")
        self.page_heading.setObjectName("pageHeading")
        header_layout.addWidget(self.page_heading)
        header_layout.addStretch(1)
        self.search_box = QLineEdit()
        self.search_box.setPlaceholderText("⌕   Buscar na sua biblioteca…")
        self.search_box.setMinimumWidth(180)
        self.search_box.setMaximumWidth(440)
        self.search_box.setClearButtonEnabled(True)
        self.search_box.textChanged.connect(self._refresh_game_lists)
        header_layout.addWidget(self.search_box, 1)
        self.top_add_btn = QPushButton("＋  Adicionar jogo")
        self.top_add_btn.setObjectName("primaryButton")
        self.top_add_btn.clicked.connect(self._add_game)
        header_layout.addWidget(self.top_add_btn)
        right_layout.addWidget(header)
        self.stack = QStackedWidget()
        right_layout.addWidget(self.stack, 1)
        self.status = PlainTextLabel("Pronto · Seus dados ficam neste computador")
        self.status.setObjectName("statusBar")
        right_layout.addWidget(self.status)
        root_layout.addWidget(right, 1)

        self.pages: dict[str, QWidget] = {}
        self._build_home()
        self._build_library_page()
        self._build_catalog()
        self._build_system()
        self._build_about()

    def _apply_theme(self) -> None:
        self.setStyleSheet("""
            QMainWindow { background: #080f1b; }
            QWidget { background: transparent; color: #eef4fc; font-family: 'Segoe UI'; font-size: 13px; }
            QWidget#root, QWidget#homePage, QScrollArea#homeScroll { background: #080f1b; }
            #sidebar { background: #091321; border-right: 1px solid #1c2a3d; }
            #topbar { background: #0a1220; border-bottom: 1px solid #1a2638; }
            #brandName { font-size: 18px; font-weight: 750; color: #ffffff; }
            #brandSub, #eyebrow { color: #889bb3; font-size: 9px; font-weight: 700; letter-spacing: 1.2px; }
            #eyebrow { margin: 3px 0 5px 5px; }
            #pageHeading { font-size: 19px; font-weight: 700; }
            #navButton { text-align: left; border: 0; border-radius: 9px; padding: 11px 10px; color: #aebdd0; background: transparent; }
            #navButton:hover, #navButton[active="true"] { color: #f3f8ff; background: #10233a; border: 1px solid #1d4965; }
            #navButton[active="true"] { border-left: 3px solid #27bbed; }
            #sideNotice { color: #a9b9c9; font-size: 10px; padding: 10px; border: 1px solid #263347; border-radius: 8px; background: #101c2b; }
            #statusBar { color: #8294aa; background: #091321; border-top: 1px solid #1b2a3b; padding: 7px 16px; font-size: 10px; }
            QLineEdit, QComboBox, QListWidget, QPlainTextEdit { background: #0d1828; border: 1px solid #26364b; border-radius: 9px; padding: 9px; selection-background-color: #174968; }
            QLineEdit:focus, QComboBox:focus, QPlainTextEdit:focus { border-color: #37bee8; }
            QPushButton { background: #172438; border: 1px solid #2b3b52; border-radius: 9px; padding: 9px 12px; color: #e9f4fc; }
            QPushButton:hover { background: #20374b; border-color: #47bfe5; }
            QPushButton#primaryButton { background: #087df2; border-color: #2991ff; color: white; font-weight: 700; padding: 10px 17px; }
            QPushButton#primaryButton:hover { background: #168cff; }
            QPushButton#dangerButton { color: #ffb6ba; border-color: #73414b; }
            QFrame#panel, QFrame#hero { background: #101a2b; border: 1px solid #233149; border-radius: 14px; }
            QFrame#hero { background: qlineargradient(x1:0,y1:0,x2:1,y2:1,stop:0 #10223a,stop:.55 #0d1a2e,stop:1 #0c1728); border: 1px solid #233650; }
            QFrame#heroArtwork { background: rgba(14, 34, 57, 90); border: 1px solid rgba(66, 191, 255, 65); border-radius: 95px; }
            QFrame#heroRing { background: transparent; border: 1px solid rgba(66, 191, 255, 42); border-radius: 72px; }
            QFrame#heroRingInner { background: rgba(10, 24, 42, 80); border: 1px solid rgba(66, 191, 255, 32); border-radius: 48px; }
            QFrame#emptyLibrary { background: #0d1728; border: 1px dashed #263851; border-radius: 10px; }
            QFrame#homeAside { background: #101a2b; border: 1px solid #233149; border-radius: 14px; }
            QLabel#muted { color: #9eacc1; }
            QLabel#eyebrowAccent { color: #55c8eb; font-size: 10px; font-weight: 700; letter-spacing: 1px; }
            QLabel#statValue { font-size: 24px; font-weight: 700; color: #ffffff; }
            QLabel#statLabel { color: #9eb2c6; font-size: 10px; }
            QCheckBox { spacing: 8px; color: #c5d5e4; }
            QCheckBox::indicator { width: 16px; height: 16px; }
            QScrollArea { border: none; background: transparent; }
            QScrollBar:vertical { background: #091321; width: 10px; margin: 0; border: none; }
            QScrollBar::handle:vertical { background: #243a56; min-height: 26px; border-radius: 4px; }
            QScrollBar::handle:vertical:hover { background: #168cff; }
            QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical { height: 0; border: none; background: transparent; }
            QScrollBar::add-page:vertical, QScrollBar::sub-page:vertical { background: #091321; }
            QScrollBar:horizontal { background: #091321; height: 10px; margin: 0; border: none; }
            QScrollBar::handle:horizontal { background: #243a56; min-width: 26px; border-radius: 4px; }
            QScrollBar::handle:horizontal:hover { background: #168cff; }
            QScrollBar::add-line:horizontal, QScrollBar::sub-line:horizontal { width: 0; border: none; background: transparent; }
            QScrollBar::add-page:horizontal, QScrollBar::sub-page:horizontal { background: #091321; }
        """)

    def _panel(self, layout: QVBoxLayout, title: str | None = None) -> QFrame:
        frame = QFrame()
        frame.setObjectName("panel")
        box = QVBoxLayout(frame)
        box.setContentsMargins(18, 16, 18, 16)
        box.setSpacing(10)
        if title:
            heading = PlainTextLabel(title)
            heading.setStyleSheet("font-weight: 700; font-size: 14px;")
            box.addWidget(heading)
        layout.addWidget(frame)
        return frame

    def _build_home(self) -> None:
        page = QWidget()
        page.setObjectName("homePage")
        layout = QVBoxLayout(page)
        layout.setContentsMargins(24, 15, 24, 14)
        layout.setSpacing(11)

        hero = QFrame()
        hero.setObjectName("hero")
        hero.setMinimumHeight(270)
        hero_box = QHBoxLayout(hero)
        hero_box.setContentsMargins(30, 22, 28, 22)
        hero_box.setSpacing(18)
        hero_copy = QVBoxLayout()
        hero_copy.setSpacing(6)
        banner = PlainTextLabel("—   SUA BIBLIOTECA, NO SEU CONTROLE")
        banner.setObjectName("eyebrowAccent")
        hero_copy.addWidget(banner)
        statement = PlainTextLabel("Seus jogos.\nSeu espaço.")
        statement.setStyleSheet("font-size: 32px; font-weight: 800; line-height: 1.1;")
        hero_copy.addWidget(statement)
        copy = PlainTextLabel("Adicione os executáveis que você escolher e mantenha sua biblioteca organizada em um só lugar.")
        copy.setObjectName("muted")
        copy.setWordWrap(True)
        copy.setMaximumWidth(540)
        hero_copy.addWidget(copy)
        add = QPushButton("＋  Adicionar jogo")
        add.setObjectName("primaryButton")
        add.setMaximumWidth(170)
        add.clicked.connect(self._add_game)
        hero_copy.addWidget(add, 0, Qt.AlignmentFlag.AlignLeft)
        hero_copy.addStretch(1)
        hero_box.addLayout(hero_copy, 1)
        artwork = QFrame()
        artwork.setObjectName("heroArtwork")
        artwork.setFixedSize(190, 190)
        artwork_outer = QVBoxLayout(artwork)
        artwork_outer.setContentsMargins(19, 19, 19, 19)
        ring = QFrame()
        ring.setObjectName("heroRing")
        ring_layout = QVBoxLayout(ring)
        ring_layout.setContentsMargins(20, 20, 20, 20)
        inner_ring = QFrame()
        inner_ring.setObjectName("heroRingInner")
        inner_layout = QVBoxLayout(inner_ring)
        inner_layout.setContentsMargins(5, 5, 5, 5)
        brand_text = PlainTextLabel("VKxd")
        brand_text.setAlignment(Qt.AlignmentFlag.AlignCenter)
        brand_text.setStyleSheet("font-size: 26px; font-weight: 800; color: #d7f6ff;")
        inner_layout.addWidget(brand_text)
        ring_layout.addWidget(inner_ring)
        artwork_outer.addWidget(ring)
        hero_box.addWidget(artwork, 0, Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(hero)

        content = QHBoxLayout()
        content.setSpacing(12)
        library = QFrame()
        library.setObjectName("panel")
        library_box = QVBoxLayout(library)
        library_box.setContentsMargins(16, 13, 16, 12)
        library_box.setSpacing(8)
        kicker = PlainTextLabel("BIBLIOTECA PESSOAL")
        kicker.setObjectName("eyebrowAccent")
        library_box.addWidget(kicker)
        header = QHBoxLayout()
        title = PlainTextLabel("Meus jogos")
        title.setStyleSheet("font-size: 19px; font-weight: 700;")
        header.addWidget(title)
        header.addStretch(1)
        view = QPushButton("Ver biblioteca   →")
        view.setFlat(True)
        view.clicked.connect(lambda: self._set_page("library"))
        header.addWidget(view)
        library_box.addLayout(header)
        self.recent_list = QListWidget()
        self.recent_list.setObjectName("recentList")
        self.recent_list.itemDoubleClicked.connect(lambda item: self._select_game(item.data(Qt.ItemDataRole.UserRole), "library"))
        self.recent_list.setVisible(False)
        library_box.addWidget(self.recent_list, 1)
        empty_box = QFrame()
        empty_box.setObjectName("emptyLibrary")
        empty_box.setMinimumHeight(250)
        empty_layout = QVBoxLayout(empty_box)
        empty_layout.setContentsMargins(14, 10, 14, 10)
        empty_layout.setSpacing(7)
        empty_layout.addStretch(1)
        icon = PlainTextLabel("⌘")
        icon.setStyleSheet("font-size: 26px; color: #56c8f0; background: #132944; border-radius: 14px; padding: 12px;")
        icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
        empty_layout.addWidget(icon, 0, Qt.AlignmentFlag.AlignHCenter)
        empty_title = PlainTextLabel("Sua biblioteca está vazia")
        empty_title.setStyleSheet("font-size: 16px; font-weight: 700;")
        empty_title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        empty_layout.addWidget(empty_title)
        empty_copy = PlainTextLabel("Adicione manualmente um executável. Nenhum jogo é incluído automaticamente.")
        empty_copy.setObjectName("muted")
        empty_copy.setAlignment(Qt.AlignmentFlag.AlignCenter)
        empty_copy.setWordWrap(True)
        empty_copy.setMaximumWidth(420)
        empty_copy.setMinimumHeight(48)
        empty_layout.addWidget(empty_copy, 0, Qt.AlignmentFlag.AlignHCenter)
        empty_add = QPushButton("＋  Adicionar jogo")
        empty_add.setObjectName("primaryButton")
        empty_add.clicked.connect(self._add_game)
        empty_layout.addWidget(empty_add, 0, Qt.AlignmentFlag.AlignHCenter)
        empty_layout.addStretch(1)
        library_box.addWidget(empty_box, 1)
        self.home_empty = empty_box
        content.addWidget(library, 7)

        aside = QVBoxLayout()
        aside.setSpacing(10)
        start_card = QFrame()
        start_card.setObjectName("homeAside")
        start_box = QVBoxLayout(start_card)
        start_box.setContentsMargins(15, 12, 15, 12)
        start_box.setSpacing(6)
        badge = PlainTextLabel("▱")
        badge.setStyleSheet("font-size: 18px; color: #56c8f0; background: #132944; border-radius: 10px; padding: 8px;")
        badge.setMaximumWidth(42)
        start_box.addWidget(badge)
        label = PlainTextLabel("COMECE POR AQUI")
        label.setObjectName("eyebrowAccent")
        start_box.addWidget(label)
        start_title = PlainTextLabel("Adicione seu primeiro jogo")
        start_title.setStyleSheet("font-size: 15px; font-weight: 700;")
        start_box.addWidget(start_title)
        start_copy = PlainTextLabel("Escolha um arquivo executável. Só os jogos adicionados por você aparecem na biblioteca.")
        start_copy.setObjectName("muted")
        start_copy.setWordWrap(True)
        start_box.addWidget(start_copy)
        choose = QPushButton("▱  Escolher executável")
        choose.clicked.connect(self._add_game)
        start_box.addWidget(choose, 0, Qt.AlignmentFlag.AlignLeft)
        aside.addWidget(start_card)

        dxvk = QFrame()
        dxvk.setObjectName("homeAside")
        dxvk_box = QVBoxLayout(dxvk)
        dxvk_box.setContentsMargins(15, 12, 15, 12)
        dxvk_box.setSpacing(6)
        gear = PlainTextLabel("⚙")
        gear.setStyleSheet("font-size: 18px; color: #56c8f0; background: #132944; border-radius: 10px; padding: 8px;")
        gear.setMaximumWidth(42)
        dxvk_box.addWidget(gear)
        dxvk_label = PlainTextLabel("CONFIGURAÇÃO OPCIONAL")
        dxvk_label.setObjectName("eyebrowAccent")
        dxvk_box.addWidget(dxvk_label)
        dxvk_title = PlainTextLabel("DXVK, por jogo")
        dxvk_title.setStyleSheet("font-size: 15px; font-weight: 700;")
        dxvk_box.addWidget(dxvk_title)
        dxvk_copy = PlainTextLabel("Edite um arquivo dxvk.conf individual. Sem presets e sem instalação de componentes.")
        dxvk_copy.setObjectName("muted")
        dxvk_copy.setWordWrap(True)
        dxvk_box.addWidget(dxvk_copy)
        dxvk_link = QPushButton("Sobre as configurações   →")
        dxvk_link.setFlat(True)
        dxvk_link.clicked.connect(lambda: self._set_page("about"))
        dxvk_box.addWidget(dxvk_link, 0, Qt.AlignmentFlag.AlignLeft)
        aside.addWidget(dxvk)
        aside.addStretch(1)
        content.addLayout(aside, 3)
        layout.addLayout(content, 1)

        # Mantém o destino usado pelo verificador de releases; os detalhes ficam na tela Sobre.
        self.home_update_info = PlainTextLabel("Consulte atualizações em Sobre.")
        self.home_update_info.hide()
        self.stat_labels: dict[str, QLabel] = {}
        for key in ("games", "favorites", "played"):
            self.stat_labels[key] = PlainTextLabel("0")
        scroll = QScrollArea()
        scroll.setObjectName("homeScroll")
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        scroll.setWidget(page)
        self._add_page("home", scroll)

    def _build_library_page(self) -> None:
        self.library_page = QWidget()
        layout = QVBoxLayout(self.library_page)
        layout.setContentsMargins(24, 22, 24, 22)
        intro = PlainTextLabel("Sua biblioteca começa vazia. Escolha os arquivos .exe que quer adicionar; remover uma entrada nunca apaga o executável.")
        intro.setObjectName("muted")
        intro.setWordWrap(True)
        layout.addWidget(intro)
        splitter = QSplitter(Qt.Orientation.Horizontal)
        splitter.setChildrenCollapsible(False)
        list_panel = QFrame()
        list_panel.setObjectName("panel")
        list_box = QVBoxLayout(list_panel)
        list_box.setContentsMargins(14, 14, 14, 14)
        list_top = QHBoxLayout()
        self.game_count = PlainTextLabel("JOGOS ADICIONADOS · 0")
        self.game_count.setObjectName("eyebrowAccent")
        list_top.addWidget(self.game_count)
        list_top.addStretch(1)
        self.sort_button = QPushButton("Ordenar: recentes")
        self.sort_button.clicked.connect(self._toggle_sort)
        list_top.addWidget(self.sort_button)
        list_box.addLayout(list_top)
        self.empty_game_label = PlainTextLabel("")
        self.empty_game_label.setObjectName("muted")
        self.empty_game_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.empty_game_label.setWordWrap(True)
        list_box.addWidget(self.empty_game_label, 1)
        self.game_list = QListWidget()
        self.game_list.currentItemChanged.connect(self._on_game_selected)
        list_box.addWidget(self.game_list, 1)
        splitter.addWidget(list_panel)
        self.detail_scroll = QScrollArea()
        self.detail_scroll.setWidgetResizable(True)
        self.detail_host = QWidget()
        self.detail_layout = QVBoxLayout(self.detail_host)
        self.detail_layout.setContentsMargins(8, 0, 0, 0)
        self.detail_scroll.setWidget(self.detail_host)
        splitter.addWidget(self.detail_scroll)
        splitter.setSizes([350, 700])
        layout.addWidget(splitter, 1)
        self._add_page("library", self.library_page)
        self.pages["favorites"] = self.library_page
        self.pages["history"] = self.library_page

    def _build_catalog(self) -> None:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(24, 22, 24, 22)
        intro = PlainTextLabel("Consulte releases públicas de fontes oficiais e forks. Selecionar um asset não baixa nem altera arquivos do jogo.")
        intro.setObjectName("muted")
        intro.setWordWrap(True)
        layout.addWidget(intro)
        source_panel = QFrame()
        source_panel.setObjectName("panel")
        source_layout = QVBoxLayout(source_panel)
        source_layout.setContentsMargins(17, 15, 17, 15)
        source_layout.addWidget(PlainTextLabel("FONTES DE RELEASES"))
        source_row = QHBoxLayout()
        self.source_combo = QComboBox()
        self.source_combo.setMinimumWidth(400)
        source_row.addWidget(self.source_combo, 1)
        self.fetch_button = QPushButton("Consultar releases")
        self.fetch_button.setObjectName("primaryButton")
        self.fetch_button.clicked.connect(self._fetch_releases)
        source_row.addWidget(self.fetch_button)
        source_layout.addLayout(source_row)
        add_row = QHBoxLayout()
        self.source_url = QLineEdit()
        self.source_url.setPlaceholderText("https://github.com/owner/repository ou https://gitlab.com/group/project")
        add_row.addWidget(self.source_url, 1)
        add_source = QPushButton("＋  Adicionar fonte pública")
        add_source.clicked.connect(self._add_source)
        add_row.addWidget(add_source)
        source_layout.addLayout(add_row)
        layout.addWidget(source_panel)
        self.release_list = QListWidget()
        self.release_list.setMinimumHeight(180)
        release_panel = QFrame()
        release_panel.setObjectName("panel")
        release_box = QVBoxLayout(release_panel)
        release_box.addWidget(PlainTextLabel("VERSÕES PUBLICADAS PELA FONTE"))
        release_box.addWidget(self.release_list, 1)
        layout.addWidget(release_panel, 1)
        self.release_info = PlainTextLabel("Nenhuma release selecionada.")
        self.release_info.setObjectName("muted")
        self.release_info.setWordWrap(True)
        layout.addWidget(self.release_info)
        associate_row = QHBoxLayout()
        self.game_target_combo = QComboBox()
        self.game_target_combo.setMinimumWidth(350)
        associate_row.addWidget(PlainTextLabel("Perfil do jogo:"))
        associate_row.addWidget(self.game_target_combo, 1)
        use_asset = QPushButton("Usar asset selecionado no perfil")
        use_asset.setObjectName("primaryButton")
        use_asset.clicked.connect(self._use_release)
        associate_row.addWidget(use_asset)
        layout.addLayout(associate_row)
        self.release_list.currentRowChanged.connect(self._release_selected)
        self._add_page("catalog", page)

    def _build_system(self) -> None:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(24, 22, 24, 22)
        top = QHBoxLayout()
        self.system_title = PlainTextLabel("Meu sistema")
        self.system_title.setStyleSheet("font-size: 24px; font-weight: 700;")
        top.addWidget(self.system_title)
        top.addStretch(1)
        refresh = QPushButton("↻  Detectar novamente")
        refresh.clicked.connect(self._refresh_hardware)
        top.addWidget(refresh)
        layout.addLayout(top)
        note = PlainTextLabel("Inventário lido localmente. Nenhuma informação de hardware é enviada para a nuvem.")
        note.setObjectName("muted")
        layout.addWidget(note)
        self.hardware_panel = self._panel(layout, "RESUMO DO EQUIPAMENTO")
        self.hardware_info = PlainTextLabel("Use Detectar novamente para consultar o inventário do Windows.")
        self.hardware_info.setWordWrap(True)
        self.hardware_info.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
        self.hardware_panel.layout().addWidget(self.hardware_info)
        rec = self._panel(layout, "Orientação")
        self.hardware_recommendation = PlainTextLabel("As sugestões são heurísticas; não comprovam suporte Vulkan, compatibilidade, desempenho ou estabilidade.")
        self.hardware_recommendation.setWordWrap(True)
        self.hardware_recommendation.setObjectName("muted")
        rec.layout().addWidget(self.hardware_recommendation)
        layout.addStretch(1)
        self._add_page("system", page)

    def _build_about(self) -> None:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(24, 22, 24, 22)
        heading = PlainTextLabel("Sobre e ajuda")
        heading.setStyleSheet("font-size: 25px; font-weight: 700;")
        layout.addWidget(heading)
        intro = PlainTextLabel("Aplicativo desktop em Python com widgets PySide6. A interface não contém HTML, navegador embutido ou WebView.")
        intro.setObjectName("muted")
        intro.setWordWrap(True)
        layout.addWidget(intro)
        panel = self._panel(layout, "Biblioteca, privacidade e histórico")
        text = PlainTextLabel("A lista começa vazia e só recebe executáveis escolhidos manualmente. Remover uma entrada não exclui o jogo. Busca, favoritos, perfis locais e histórico ficam neste computador. O histórico guarda o horário mais recente de inicialização por jogo, não um log completo.")
        text.setWordWrap(True)
        panel.layout().addWidget(text)
        security = self._panel(layout, "DLLs, anti-cheat e compatibilidade")
        warning = PlainTextLabel("Selecionar uma release não altera o jogo. Aplicação e restauração são ações distintas, explícitas e confirmadas, com backup local e verificação de hashes. DLLs podem causar falhas, violar termos, acionar anti-cheat ou resultar em suspensão/banimento. Não aplique em jogos protegidos sem autorização do publicador. DXVK/VKD3D-Proton são primariamente voltados a Wine/Proton; o uso no Windows não garante compatibilidade. Este launcher não instala drivers, não injeta código em processos e não valida ICD Vulkan.")
        warning.setWordWrap(True)
        warning.setStyleSheet("color: #edc777;")
        security.layout().addWidget(warning)
        layout.addWidget(panel)
        layout.addWidget(security)
        sources = self._panel(layout, "Fontes upstream")
        for label, url in [("DXVK oficial", "https://github.com/doitsujin/DXVK"), ("VKD3D-Proton oficial", "https://github.com/HansKristian-Work/vkd3d-proton"), ("DXVK GPLAsync · Ph42oN", "https://gitlab.com/Ph42oN/dxvk-gplasync"), ("DXVK async · Sporif", "https://github.com/Sporif/dxvk-async")]:
            link = QPushButton(label)
            link.clicked.connect(lambda _checked=False, target=url: QDesktopServices.openUrl(QUrl(target)))
            sources.layout().addWidget(link)
        layout.addWidget(sources)
        updates = self._panel(layout, "Atualizações do canal Python")
        self.update_info = PlainTextLabel(f"Versão local: {core.APP_VERSION}. A verificação consulta somente metadados públicos.")
        self.update_info.setWordWrap(True)
        updates.layout().addWidget(self.update_info)
        update_actions = QHBoxLayout()
        check_updates = QPushButton("Verificar atualizações")
        check_updates.clicked.connect(lambda: self._check_updates(silent=False))
        update_actions.addWidget(check_updates)
        self.update_release_button = QPushButton("Abrir página da release")
        self.update_release_button.setEnabled(False)
        self.update_release_button.clicked.connect(self._open_update_release)
        update_actions.addWidget(self.update_release_button)
        update_actions.addStretch(1)
        updates.layout().addLayout(update_actions)
        layout.addWidget(updates)
        layout.addStretch(1)
        self._add_page("about", page)

    def _add_page(self, key: str, widget: QWidget) -> None:
        self.pages[key] = widget
        self.stack.addWidget(widget)

    def _set_page(self, page: str) -> None:
        if page not in self.pages:
            return
        game_pages = {"library", "favorites", "history"}
        if page not in game_pages and self.current_page in game_pages:
            self.search_box.clear()
        self.current_page = page
        self.stack.setCurrentWidget(self.pages[page])
        titles = {"home": "Início", "library": "Minha biblioteca", "favorites": "Favoritos", "history": "Histórico", "catalog": "Catálogo de releases", "system": "Meu sistema", "about": "Sobre e ajuda"}
        self.page_heading.setText(titles[page])
        for key, button in self.nav_buttons.items():
            button.setProperty("active", "true" if key == page else "false")
            button.style().unpolish(button)
            button.style().polish(button)
        self.search_box.setVisible(page in {"library", "favorites", "history"})
        self._refresh_all()
        if page == "system" and not self.hardware_info.text().startswith("Sistema operacional"):
            self._refresh_hardware()

    def _refresh_all(self) -> None:
        self._refresh_game_lists()
        self._refresh_catalog_controls()
        self._refresh_home_stats()
        if self.selected_game_id:
            self._render_selected_game()

    def _persist(self) -> bool:
        try:
            core.save_store(self.store_path, self.store)
            return True
        except OSError as exc:
            self._set_status(f"Não foi possível salvar os dados locais: {exc}", True)
            return False

    def _set_status(self, message: str, error: bool = False) -> None:
        self.status.setText(message)
        self.status.setStyleSheet("color: #ff9ea8;" if error else "")

    def _run_worker(self, fn: Callable[[], Any], callback: Callable[[Any, Exception | None], None]) -> None:
        worker = Worker(fn)
        self._workers.add(worker)
        self._callbacks[worker.task_id] = callback
        worker.signals.finished.connect(self._on_worker_finished)
        self.thread_pool.start(worker)

    @Slot(object, object, object)
    def _on_worker_finished(self, task_id: str, result: Any, error: Exception | None) -> None:
        self._workers = {worker for worker in self._workers if worker.task_id != task_id}
        callback = self._callbacks.pop(task_id, None)
        if callback:
            callback(result, error)

    def _add_game(self) -> None:
        filename, _ = QFileDialog.getOpenFileName(self, "Escolha o executável do jogo", "", "Executáveis do Windows (*.exe)")
        if not filename:
            return
        path = str(Path(filename).resolve())
        if any(os.path.normcase(item["path"]) == os.path.normcase(path) for item in self.store["games"]):
            self._set_status("Esse executável já está na biblioteca.")
            return
        game = {"id": uuid.uuid4().hex, "title": Path(path).stem, "path": path, "added_at": core.now_stamp(), "last_played": None, "favorite": False, "profile": {"layer": "DXVK", "architecture": "x64", "release": "latest", "asset_name": None, "asset_url": None, "asset_sha256": None, "hud": False, "async_option": False, "state_cache": True, "vkd3d_config": "", "fork": False}}
        self.store["games"].append(game)
        self.selected_game_id = game["id"]
        if not self._persist():
            self.store["games"].remove(game)
            self.selected_game_id = None
            self._refresh_all()
            return
        self._refresh_all()
        self._set_page("library")
        self._set_status(f"Adicionado à biblioteca: {game['title']}")

    def _games_for_page(self) -> list[dict[str, Any]]:
        mode = self.current_page if self.current_page in {"favorites", "history"} else "library"
        return core.visible_games(self.store["games"], mode, self.search_box.text(), self.sort_alpha)

    def _refresh_game_lists(self) -> None:
        if not hasattr(self, "game_list"):
            return
        if self.current_page in {"library", "favorites", "history"}:
            visible_games = self._games_for_page()
            self.game_count.setText(f"{len(visible_games)} JOGO(S) NESTA LISTA")
            self.sort_button.setText("Ordenar: A–Z" if self.sort_alpha else "Ordenar: recentes")
            old_id = self.selected_game_id
            self.game_list.blockSignals(True)
            self.game_list.clear()
            for game in visible_games:
                last = f" · último início {game['last_played']}" if game.get("last_played") else " · ainda não iniciado"
                fav = "★  " if game.get("favorite") else "☆  "
                item = QListWidgetItem(f"{fav}{game['title']}{last}")
                item.setData(Qt.ItemDataRole.UserRole, game["id"])
                self.game_list.addItem(item)
                if game["id"] == old_id:
                    self.game_list.setCurrentItem(item)
            self.game_list.blockSignals(False)
            self.game_list.setVisible(bool(visible_games))
            self.empty_game_label.setVisible(not visible_games)
            if self.search_box.text().strip():
                self.empty_game_label.setText("Nenhum jogo corresponde à busca. Limpe o filtro ou tente outro nome/caminho.")
            elif self.current_page == "favorites":
                self.empty_game_label.setText("Nenhum favorito ainda. Marque um jogo com a estrela para vê-lo aqui.")
            elif self.current_page == "history":
                self.empty_game_label.setText("Nenhum jogo iniciado. Os executáveis abertos pelo launcher aparecem aqui.")
            else:
                self.empty_game_label.setText("Sua biblioteca está vazia. Adicione um executável para começar.")
            if old_id and not any(g["id"] == old_id for g in visible_games):
                self.selected_game_id = None
            self._render_selected_game()
        if hasattr(self, "recent_list"):
            self.recent_list.clear()
            recent = sorted((g for g in self.store["games"] if g.get("last_played")), key=lambda g: g["last_played"], reverse=True)[:5]
            for game in recent:
                item = QListWidgetItem(f"▶  {game['title']}  ·  {game['last_played']}")
                item.setData(Qt.ItemDataRole.UserRole, game["id"])
                self.recent_list.addItem(item)
            self.recent_list.setVisible(bool(self.store["games"]))
            if hasattr(self, "home_empty"):
                self.home_empty.setVisible(not bool(self.store["games"]))
            if not recent:
                self.recent_list.addItem("Nenhum jogo iniciado ainda.")

    def _refresh_home_stats(self) -> None:
        if not hasattr(self, "stat_labels"):
            return
        games = self.store["games"]
        self.stat_labels["games"].setText(str(len(games)))
        self.stat_labels["favorites"].setText(str(sum(bool(g.get("favorite")) for g in games)))
        self.stat_labels["played"].setText(str(sum(bool(g.get("last_played")) for g in games)))

    def _toggle_sort(self) -> None:
        self.sort_alpha = not self.sort_alpha
        self._refresh_game_lists()

    def _select_game(self, game_id: str | None, page: str = "library") -> None:
        self.selected_game_id = game_id
        self._set_page(page)
        if page != "library":
            self._set_page("library")
        self._refresh_game_lists()
        for index in range(self.game_list.count()):
            item = self.game_list.item(index)
            if item.data(Qt.ItemDataRole.UserRole) == game_id:
                self.game_list.setCurrentItem(item)
                break

    def _on_game_selected(self, current: QListWidgetItem | None, _previous: QListWidgetItem | None) -> None:
        self.selected_game_id = current.data(Qt.ItemDataRole.UserRole) if current else None
        self._render_selected_game()

    def _selected_game(self) -> dict[str, Any] | None:
        return next((g for g in self.store["games"] if g["id"] == self.selected_game_id), None)

    def _clear_layout(self, layout: QVBoxLayout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            widget = item.widget()
            if widget:
                widget.hide()
                widget.deleteLater()

    def _render_selected_game(self) -> None:
        if not hasattr(self, "detail_layout"):
            return
        self._clear_layout(self.detail_layout)
        game = self._selected_game()
        if not game:
            empty = QFrame()
            empty.setObjectName("panel")
            box = QVBoxLayout(empty)
            title = PlainTextLabel("Selecione um jogo")
            title.setStyleSheet("font-size: 21px; font-weight: 700;")
            help_text = PlainTextLabel("Adicione um executável para salvar preferências gráficas locais por jogo.")
            help_text.setObjectName("muted")
            help_text.setWordWrap(True)
            box.addWidget(title)
            box.addWidget(help_text)
            self.detail_layout.addWidget(empty)
            self.detail_layout.addStretch(1)
            return
        card = QFrame()
        card.setObjectName("panel")
        box = QVBoxLayout(card)
        box.setContentsMargins(18, 17, 18, 17)
        title = PlainTextLabel(game["title"])
        title.setStyleSheet("font-size: 21px; font-weight: 700;")
        path_label = PlainTextLabel(game["path"])
        path_label.setObjectName("muted")
        path_label.setWordWrap(True)
        path_label.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
        box.addWidget(title)
        box.addWidget(path_label)
        buttons = QHBoxLayout()
        launch = QPushButton("▶  Iniciar executável")
        launch.setObjectName("primaryButton")
        launch.clicked.connect(self._launch_selected)
        buttons.addWidget(launch)
        favorite = QPushButton("★  Remover favorito" if game.get("favorite") else "☆  Favoritar")
        favorite.clicked.connect(lambda: self._toggle_favorite(game["id"]))
        buttons.addWidget(favorite)
        remove = QPushButton("Remover da biblioteca")
        remove.setObjectName("dangerButton")
        remove.clicked.connect(self._remove_selected)
        buttons.addWidget(remove)
        box.addLayout(buttons)
        box.addWidget(PlainTextLabel("PERFIL GRÁFICO DESTE JOGO"))
        profile = game["profile"]
        layer = QComboBox()
        layer.addItems(["DXVK", "VKD3D-Proton"])
        layer.setCurrentText(profile.get("layer", "DXVK"))
        arch = QComboBox()
        arch.addItems(["x64", "x32"])
        arch.setCurrentText(profile.get("architecture", "x64"))
        release = QLineEdit(profile.get("release", "latest"))
        release.setPlaceholderText("Tag da release selecionada")
        form_row = QHBoxLayout()
        form_row.addWidget(PlainTextLabel("Camada"))
        form_row.addWidget(layer)
        form_row.addWidget(PlainTextLabel("Arquitetura DLL"))
        form_row.addWidget(arch)
        box.addLayout(form_row)
        box.addWidget(PlainTextLabel("Release / tag"))
        box.addWidget(release)
        hud = QCheckBox("DXVK HUD (FPS, frametimes e dispositivo)")
        hud.setChecked(bool(profile.get("hud")))
        async_box = QCheckBox("DXVK_ASYNC=1 (somente fork compatível que documenta a opção)")
        async_box.setChecked(bool(profile.get("async_option")))
        cache = QCheckBox("Manter cache de estado DXVK")
        cache.setChecked(bool(profile.get("state_cache", True)))
        vkd3d_config = QLineEdit(profile.get("vkd3d_config", ""))
        vkd3d_config.setPlaceholderText("VKD3D_CONFIG (valores dependem da versão)")
        box.addWidget(hud)
        box.addWidget(async_box)
        box.addWidget(cache)
        box.addWidget(PlainTextLabel("VKD3D_CONFIG · opcional"))
        box.addWidget(vkd3d_config)
        box.addWidget(PlainTextLabel("DXVK_CONFIG_FILE · dxvk.conf personalizado (opcional)"))
        dxvk_conf = QPlainTextEdit(profile.get("dxvk_conf", ""))
        dxvk_conf.setPlaceholderText("Deixe vazio para usar os padrões do DXVK.\nInsira somente opções documentadas para sua versão.")
        dxvk_conf.setMinimumHeight(110)
        box.addWidget(dxvk_conf)
        dxvk_note = PlainTextLabel("O conteúdo é salvo nos dados do launcher e passado por DXVK_CONFIG_FILE ao iniciar com DXVK. O arquivo dxvk.conf do jogo nunca é lido nem alterado. Prefira manter vazio, salvo se precisar de uma opção documentada.")
        dxvk_note.setObjectName("muted")
        dxvk_note.setWordWrap(True)
        box.addWidget(dxvk_note)
        asset = profile.get("asset_name")
        asset_note = PlainTextLabel(f"Pacote selecionado: {asset}" if asset else "Nenhum asset instalável associado. Consulte o Catálogo.")
        asset_note.setObjectName("muted")
        asset_note.setWordWrap(True)
        box.addWidget(asset_note)
        save = QPushButton("Salvar perfil deste jogo")
        save.clicked.connect(lambda: self._save_profile(game, layer, arch, release, hud, async_box, cache, vkd3d_config, dxvk_conf))
        box.addWidget(save)
        op_row = QHBoxLayout()
        apply = QPushButton("Aplicar pacote no jogo…")
        apply.setObjectName("primaryButton")
        busy = self._active_operation_game_id is not None
        apply.setEnabled(bool(profile.get("asset_url")) and not busy)
        apply.clicked.connect(self._apply_selected)
        restore = QPushButton("Restaurar backup…")
        restore.setEnabled(core.backup_exists(game["id"], self.backup_root) and not busy)
        restore.clicked.connect(self._restore_selected)
        op_row.addWidget(apply)
        op_row.addWidget(restore)
        box.addLayout(op_row)
        warning = PlainTextLabel("Alterações são gravadas na pasta do jogo. Anti-cheat pode bloquear ou banir; confira as regras do publicador.")
        warning.setWordWrap(True)
        warning.setStyleSheet("color: #edc777; font-size: 10px;")
        box.addWidget(warning)
        for widget in (hud, async_box, cache):
            widget.setEnabled(layer.currentText() == "DXVK")
        vkd3d_config.setEnabled(layer.currentText() == "VKD3D-Proton")
        dxvk_conf.setEnabled(layer.currentText() == "DXVK")
        layer.currentTextChanged.connect(lambda value: (hud.setEnabled(value == "DXVK"), async_box.setEnabled(value == "DXVK"), cache.setEnabled(value == "DXVK"), vkd3d_config.setEnabled(value == "VKD3D-Proton"), dxvk_conf.setEnabled(value == "DXVK")))
        self.detail_layout.addWidget(card)
        self.detail_layout.addStretch(1)

    def _save_profile(self, game, layer, arch, release, hud, async_box, cache, vkd3d_config, dxvk_conf) -> None:
        profile = game["profile"]
        original = profile.copy()
        profile.update({"layer": layer.currentText(), "architecture": arch.currentText(), "release": release.text().strip() or "latest", "hud": hud.isChecked(), "async_option": async_box.isChecked(), "state_cache": cache.isChecked(), "vkd3d_config": vkd3d_config.text().strip(), "dxvk_conf": dxvk_conf.toPlainText()})
        if profile["layer"] == "VKD3D-Proton":
            profile["hud"], profile["async_option"] = False, False
        try:
            if profile.get("dxvk_conf", ""):
                core.write_dxvk_config(self.data_dir, game["id"], profile["dxvk_conf"])
        except (OSError, ValueError) as exc:
            game["profile"] = original
            QMessageBox.warning(self, "Configuração não salva", f"Não foi possível criar dxvk.conf nos dados do launcher:\n{exc}")
            return
        if not self._persist():
            game["profile"] = original
            self._render_selected_game()
            return
        self._render_selected_game()
        self._set_status("Perfil gráfico salvo para este jogo.")

    def _launch_selected(self) -> None:
        game = self._selected_game()
        if not game:
            return
        path = Path(game["path"])
        if not path.is_file():
            QMessageBox.warning(self, "Executável indisponível", "O arquivo selecionado não foi encontrado. Remova a entrada ou escolha novamente o executável.")
            return
        env = os.environ.copy()
        profile = game["profile"]
        if profile.get("layer") == "DXVK":
            env.pop("VKD3D_CONFIG", None)
            env.pop("DXVK_CONFIG_FILE", None)
            if profile.get("dxvk_conf", ""):
                try:
                    env["DXVK_CONFIG_FILE"] = str(core.write_dxvk_config(self.data_dir, game["id"], profile["dxvk_conf"]))
                except (OSError, ValueError) as exc:
                    QMessageBox.critical(self, "Falha na configuração DXVK", str(exc))
                    return
            if profile.get("hud"):
                env["DXVK_HUD"] = "fps,frametimes"
            else:
                env.pop("DXVK_HUD", None)
            if profile.get("async_option") and profile.get("fork"):
                env["DXVK_ASYNC"] = "1"
            else:
                env.pop("DXVK_ASYNC", None)
            if profile.get("state_cache", True):
                env.pop("DXVK_STATE_CACHE", None)
            else:
                env["DXVK_STATE_CACHE"] = "0"
        else:
            for key in ("DXVK_HUD", "DXVK_ASYNC", "DXVK_STATE_CACHE", "DXVK_CONFIG_FILE"):
                env.pop(key, None)
            config = profile.get("vkd3d_config", "").strip()
            if config:
                env["VKD3D_CONFIG"] = config
            else:
                env.pop("VKD3D_CONFIG", None)
        try:
            subprocess.Popen([str(path)], cwd=str(path.parent), env=env, close_fds=True)
            game["last_played"] = core.now_stamp()
            saved = self._persist()
            self._refresh_game_lists()
            message = f"Executável iniciado: {game['title']}. Variáveis do perfil foram enviadas ao processo."
            if not saved:
                message += " O horário não foi salvo localmente."
            self._set_status(message, not saved)
        except OSError as exc:
            QMessageBox.critical(self, "Falha ao iniciar", f"Não foi possível iniciar o executável:\n{exc}")

    def _toggle_favorite(self, game_id: str) -> None:
        game = next((g for g in self.store["games"] if g["id"] == game_id), None)
        if game:
            game["favorite"] = not game.get("favorite", False)
            if not self._persist():
                game["favorite"] = not game["favorite"]
                return
            self._refresh_all()

    def _remove_selected(self) -> None:
        game = self._selected_game()
        if not game:
            return
        if core.backup_exists(game["id"], self.backup_root):
            QMessageBox.warning(self, "Backup pendente", "Restaure ou resolva o backup deste jogo antes de remover sua entrada da biblioteca.")
            return
        choice = QMessageBox.question(self, "Remover da biblioteca", f"Remover {game['title']} da biblioteca? O executável original não será apagado.", QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No, QMessageBox.StandardButton.No)
        if choice != QMessageBox.StandardButton.Yes:
            return
        original_games = self.store["games"]
        self.store["games"] = [g for g in original_games if g["id"] != game["id"]]
        self.selected_game_id = None
        if not self._persist():
            self.store["games"] = original_games
            self.selected_game_id = game["id"]
            self._refresh_all()
            return
        self._refresh_all()
        self._set_status("Entrada removida. O executável foi mantido no disco.")

    def _refresh_catalog_controls(self) -> None:
        if not hasattr(self, "source_combo"):
            return
        selected = self.source_combo.currentData()
        self.source_combo.blockSignals(True)
        self.source_combo.clear()
        for source in self.store["sources"]:
            self.source_combo.addItem(f"{source['name']}  ·  {source['url']}", source["url"])
        index = self.source_combo.findData(selected)
        if index >= 0:
            self.source_combo.setCurrentIndex(index)
        self.source_combo.blockSignals(False)
        target = self.game_target_combo.currentData()
        self.game_target_combo.clear()
        self.game_target_combo.addItem("Selecione um jogo…", None)
        for game in self.store["games"]:
            self.game_target_combo.addItem(game["title"], game["id"])
        idx = self.game_target_combo.findData(target)
        if idx >= 0:
            self.game_target_combo.setCurrentIndex(idx)

    def _add_source(self) -> None:
        url = self.source_url.text().strip()
        try:
            repo = core.parse_repository(url)
        except ValueError as exc:
            QMessageBox.warning(self, "Fonte inválida", str(exc))
            return
        if any(source["url"].casefold() == repo["url"].casefold() for source in self.store["sources"]):
            self._set_status("Essa fonte já está cadastrada.")
            return
        self.store["sources"].append({"name": repo["name"], "url": repo["url"]})
        if not self._persist():
            self.store["sources"].pop()
            return
        self._refresh_catalog_controls()
        self.source_combo.setCurrentIndex(self.source_combo.count() - 1)
        self.source_url.clear()
        self._set_status(f"Fonte pública adicionada: {repo['name']}")

    def _fetch_releases(self) -> None:
        url = self.source_combo.currentData()
        if not url:
            return
        try:
            repo = core.parse_repository(url)
        except ValueError as exc:
            self._set_status(str(exc), True)
            return
        self.fetch_button.setEnabled(False)
        self.fetch_button.setText("Consultando…")
        self.release_list.clear()
        self.release_info.setText("Consultando API pública; isso não baixa os pacotes.")
        self._set_status(f"Consultando releases de {repo['name']}…")
        def done(result, error):
            self.fetch_button.setEnabled(True)
            self.fetch_button.setText("Consultar releases")
            if error:
                self._set_status(f"Consulta falhou: {error}", True)
                self.release_info.setText("A API não retornou releases. Verifique rede, endereço público e limites do provedor.")
                return
            self.releases = result
            for item in result:
                asset = item.get("asset")
                suffix = f" · asset: {asset['name']}" if asset else " · sem asset reconhecido"
                prerelease = " · pré-release" if item.get("prerelease") else ""
                row = QListWidgetItem(f"{item['tag']}{prerelease}{suffix}")
                row.setData(Qt.ItemDataRole.UserRole, item)
                self.release_list.addItem(row)
            self.release_info.setText(f"{len(result)} release(s) publicada(s) consultada(s). A seleção não modifica o jogo.")
            self._set_status(f"Consulta concluída: {len(result)} release(s).")
        self._run_worker(lambda: core.fetch_releases(repo), done)

    def _release_selected(self, row: int) -> None:
        if row < 0 or row >= self.release_list.count():
            self.release_info.setText("Nenhuma release selecionada.")
            return
        release = self.release_list.item(row).data(Qt.ItemDataRole.UserRole)
        asset = release.get("asset")
        text = f"Release {release['tag']} · {release['url']}"
        if asset:
            text += f"\nAsset: {asset['name']} · " + ("SHA-256 publicado" if asset.get("sha256") else "provedor não publicou SHA-256")
        else:
            text += "\nNenhum pacote reconhecido para instalação nesta release."
        self.release_info.setText(text)

    def _use_release(self) -> None:
        item = self.release_list.currentItem()
        game_id = self.game_target_combo.currentData()
        if not item or not game_id:
            QMessageBox.information(self, "Seleção necessária", "Escolha uma release com asset e um jogo para associá-la ao perfil.")
            return
        release = item.data(Qt.ItemDataRole.UserRole)
        asset = release.get("asset")
        if not asset:
            QMessageBox.warning(self, "Sem pacote reconhecido", "Esta release não contém um asset compatível com os formatos reconhecidos.")
            return
        source_url = self.source_combo.currentData() or ""
        is_vkd3d = "vkd3d" in source_url.casefold()
        game = next(g for g in self.store["games"] if g["id"] == game_id)
        profile = game["profile"]
        original_profile = profile.copy()
        previous_game_id = self.selected_game_id
        profile.update({"layer": "VKD3D-Proton" if is_vkd3d else "DXVK", "release": release["tag"], "asset_name": asset["name"], "asset_url": asset["url"], "asset_sha256": asset.get("sha256"), "fork": not any(token in source_url.casefold() for token in ("doitsujin/dxvk", "hans Kristian".replace(" ", "")))})
        self.selected_game_id = game_id
        if not self._persist():
            game["profile"] = original_profile
            self.selected_game_id = previous_game_id
            self._refresh_all()
            return
        self._refresh_all()
        self._set_status("Asset associado ao perfil. Nada foi baixado nem aplicado.")
        QMessageBox.information(self, "Asset associado", f"{asset['name']} foi associado ao perfil de {game['title']}. A aplicação exige uma ação separada e confirmação.")

    def _confirm_risk(self, operation: str, game: dict[str, Any]) -> bool:
        message = f"{operation} em {game['title']} altera DLLs no diretório do jogo. Isso pode causar falhas, violar os termos do publicador, acionar anti-cheat ou resultar em suspensão/banimento.\n\nContinue somente se tiver autorização do publicador e mantiver os backups."
        return QMessageBox.warning(self, "Confirmação de risco — DLL e anti-cheat", message, QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No, QMessageBox.StandardButton.No) == QMessageBox.StandardButton.Yes

    def _apply_selected(self) -> None:
        game = self._selected_game()
        if not game or self._active_operation_game_id is not None:
            return
        profile = game["profile"]
        if not profile.get("asset_url"):
            QMessageBox.information(self, "Asset necessário", "Consulte o catálogo e associe um asset ao perfil antes de aplicar.")
            return
        if not self._confirm_risk("Aplicar o pacote selecionado", game):
            return
        self._active_operation_game_id = game["id"]
        self._render_selected_game()
        self._set_status("Baixando e validando pacote; não feche o launcher…")
        self._run_worker(lambda: core.apply_package(game["id"], Path(game["path"]), profile["asset_name"], profile["asset_url"], profile.get("asset_sha256"), profile["layer"], profile["architecture"], self.backup_root), self._installer_finished)

    def _restore_selected(self) -> None:
        game = self._selected_game()
        if not game or self._active_operation_game_id is not None:
            return
        if not self._confirm_risk("Restaurar o backup original", game):
            return
        self._active_operation_game_id = game["id"]
        self._render_selected_game()
        self._set_status("Restaurando arquivos originais e preservando conflitos…")
        self._run_worker(lambda: core.restore_package(game["id"], Path(game["path"]), self.backup_root), self._restore_finished)

    def _installer_finished(self, result, error) -> None:
        self._active_operation_game_id = None
        self._render_selected_game()
        if error:
            self._set_status(f"Aplicação não concluída: {error}", True)
            QMessageBox.critical(self, "Aplicação não concluída", str(error))
            return
        self._set_status(str(result))
        self._refresh_game_lists()
        QMessageBox.information(self, "Pacote aplicado", f"{result}\n\nO jogo não foi iniciado automaticamente.")

    def _restore_finished(self, result, error) -> None:
        self._active_operation_game_id = None
        self._render_selected_game()
        if error:
            self._set_status(f"Restauração não concluída: {error}", True)
            QMessageBox.critical(self, "Restauração não concluída", str(error))
            return
        message, conflicts = result
        details = "\n".join(conflicts) if conflicts else "Nenhum conflito encontrado."
        self._set_status(message, bool(conflicts))
        self._refresh_game_lists()
        QMessageBox.warning(self, "Resultado da restauração", f"{message}\n\n{details}")

    def _check_updates(self, silent: bool = False) -> None:
        if not hasattr(self, "update_info"):
            return
        checking = f"Versão local: {core.APP_VERSION}. Consultando releases…"
        self.update_info.setText(checking)
        self.home_update_info.setText("Consultando GitHub…")
        self._set_status("Verificando atualizações do canal Python…")
        def done(result, error):
            if error:
                message = "Não foi possível verificar atualizações. O launcher continua funcionando normalmente."
                self.update_info.setText(message)
                self.home_update_info.setText("GitHub indisponível no momento; você pode tentar novamente em Sobre e ajuda.")
                self._set_status("Verificação de atualização indisponível; nenhum recurso foi bloqueado.", True)
                return
            self._update_release_url = result.get("url")
            self.update_release_button.setEnabled(bool(self._update_release_url))
            if not result.get("latest"):
                message = f"Versão local: {core.APP_VERSION}. Nenhuma release nativa beta encontrada."
                self.home_update_info.setText("Nenhuma release deste canal foi encontrada no GitHub.")
            elif result["update_available"]:
                message = f"Nova versão disponível: {result['latest']} (local: {core.APP_VERSION}). A atualização é manual; o launcher não baixa nem instala versões."
                self.home_update_info.setText(f"Nova versão disponível: {result['latest']}. Consulte a release oficial.")
            else:
                message = f"Você está na versão mais recente encontrada: {core.APP_VERSION}."
                self.home_update_info.setText(f"O canal está em dia ({core.APP_VERSION}).")
            self.update_info.setText(message)
            self._set_status("Verificação de releases concluída.")
        self._run_worker(core.check_for_updates, done)

    def _open_update_release(self) -> None:
        url = getattr(self, "_update_release_url", None)
        if url:
            QDesktopServices.openUrl(QUrl(url))

    def _refresh_hardware(self) -> None:
        self.hardware_info.setText("Consultando informações locais do equipamento…")
        self._run_worker(core.collect_hardware, self._hardware_finished)

    def _hardware_finished(self, result, error) -> None:
        if error:
            self.hardware_info.setText(f"Não foi possível consultar o inventário: {error}")
            self._set_status("Consulta de hardware falhou.", True)
            return
        lines = [
            f"Sistema operacional: {result['os']}",
            f"Processador: {result['vendor']} · {result['cpu']}",
            f"Codinome: {result['codename']}",
            f"RAM total: {core.format_bytes(result['ram_total'])}",
            f"RAM disponível: {core.format_bytes(result['ram_available'])}",
            "GPU(s): " + (", ".join(result["gpus"]) if result["gpus"] else "Nome não informado pelo Windows"),
            "VRAM: não informada por este inventário; nenhum valor estimado.",
        ]
        if result["integrated_omitted"]:
            lines.append("Uma GPU integrada reconhecida foi omitida da lista porque outro adaptador foi detectado.")
        self.hardware_info.setText("\n".join(lines))
        self._set_status("Inventário do equipamento atualizado.")

    def closeEvent(self, event) -> None:
        if self._active_operation_game_id is not None:
            QMessageBox.warning(
                self,
                "Operação em andamento",
                "A aplicação ou restauração de arquivos ainda está em andamento. Aguarde a conclusão antes de fechar o launcher.",
            )
            event.ignore()
            return
        if not self._persist():
            choice = QMessageBox.question(self, "Dados não salvos", "Não foi possível salvar os dados locais. Fechar mesmo assim e descartar as alterações recentes?", QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No, QMessageBox.StandardButton.No)
            if choice != QMessageBox.StandardButton.Yes:
                event.ignore()
                return
        event.accept()


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName(core.APP_NAME)
    app.setOrganizationName("VKxd")
    try:
        window = MainWindow()
    except Exception as exc:
        QMessageBox.critical(None, "VKxd Launcher — falha ao abrir", f"Não foi possível iniciar a interface.\n\n{exc}")
        return 1
    window.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
