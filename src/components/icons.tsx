/*
 * 화면에서 쓰는 아이콘은 모두 Hugeicons(무료 Stroke Rounded)이며 이 파일에서만 가져온다.
 * 새 아이콘은 파일별 경로로 불러와 아래 목록에 더한다. 패키지 전체를 부르면 6천 개를 읽어 빌드와 타입 검사가 느려진다.
 */
import { createElement, type ComponentProps, type ComponentType } from "react"
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon"
import AlertCircleIcon from "@hugeicons/core-free-icons/AlertCircleIcon"
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon"
import ArrowDown02Icon from "@hugeicons/core-free-icons/ArrowDown02Icon"
import ArrowDownDoubleIcon from "@hugeicons/core-free-icons/ArrowDownDoubleIcon"
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon"
import ArrowLeft02Icon from "@hugeicons/core-free-icons/ArrowLeft02Icon"
import ArrowLeftDoubleIcon from "@hugeicons/core-free-icons/ArrowLeftDoubleIcon"
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon"
import ArrowRight02Icon from "@hugeicons/core-free-icons/ArrowRight02Icon"
import ArrowRightDoubleIcon from "@hugeicons/core-free-icons/ArrowRightDoubleIcon"
import ArrowUp01Icon from "@hugeicons/core-free-icons/ArrowUp01Icon"
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon"
import ArrowUpDoubleIcon from "@hugeicons/core-free-icons/ArrowUpDoubleIcon"
import ArrowUpDownIcon from "@hugeicons/core-free-icons/ArrowUpDownIcon"
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon"
import AtIcon from "@hugeicons/core-free-icons/AtIcon"
import BookOpen01Icon from "@hugeicons/core-free-icons/BookOpen01Icon"
import BubbleChatQuestionIcon from "@hugeicons/core-free-icons/BubbleChatQuestionIcon"
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon"
import CallIcon from "@hugeicons/core-free-icons/CallIcon"
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon"
import CancelCircleIcon from "@hugeicons/core-free-icons/CancelCircleIcon"
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon"
import CircleIcon from "@hugeicons/core-free-icons/CircleIcon"
import CircleArrowUp02Icon from "@hugeicons/core-free-icons/CircleArrowUp02Icon"
import CircleEllipsisIcon from "@hugeicons/core-free-icons/CircleEllipsisIcon"
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon"
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon"
import CreditCardIcon from "@hugeicons/core-free-icons/CreditCardIcon"
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon"
import DatabaseIcon from "@hugeicons/core-free-icons/DatabaseIcon"
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon"
import DeliveryBox01Icon from "@hugeicons/core-free-icons/DeliveryBox01Icon"
import DragDropVerticalIcon from "@hugeicons/core-free-icons/DragDropVerticalIcon"
import Edit02Icon from "@hugeicons/core-free-icons/Edit02Icon"
import FileSpreadsheetIcon from "@hugeicons/core-free-icons/FileSpreadsheetIcon"
import FilterIcon from "@hugeicons/core-free-icons/FilterIcon"
import FilterHorizontalIcon from "@hugeicons/core-free-icons/FilterHorizontalIcon"
import FlashIcon from "@hugeicons/core-free-icons/FlashIcon"
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon"
import FolderOpenIcon from "@hugeicons/core-free-icons/FolderOpenIcon"
import FolderTreeIcon from "@hugeicons/core-free-icons/FolderTreeIcon"
import GiftIcon from "@hugeicons/core-free-icons/GiftIcon"
import HelpCircleIcon from "@hugeicons/core-free-icons/HelpCircleIcon"
import Home03Icon from "@hugeicons/core-free-icons/Home03Icon"
import Image01Icon from "@hugeicons/core-free-icons/Image01Icon"
import ImageAdd02Icon from "@hugeicons/core-free-icons/ImageAdd02Icon"
import ImageNotFound01Icon from "@hugeicons/core-free-icons/ImageNotFound01Icon"
import ImagesIcon from "@hugeicons/core-free-icons/ImagesIcon"
import ImportIcon from "@hugeicons/core-free-icons/ImportIcon"
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon"
import Layers01Icon from "@hugeicons/core-free-icons/Layers01Icon"
import LayoutThreeColumnIcon from "@hugeicons/core-free-icons/LayoutThreeColumnIcon"
import LeftToRightListBulletIcon from "@hugeicons/core-free-icons/LeftToRightListBulletIcon"
import Link04Icon from "@hugeicons/core-free-icons/Link04Icon"
import LinkSquare02Icon from "@hugeicons/core-free-icons/LinkSquare02Icon"
import LoaderCircleIcon from "@hugeicons/core-free-icons/LoaderCircleIcon"
import Logout03Icon from "@hugeicons/core-free-icons/Logout03Icon"
import Megaphone01Icon from "@hugeicons/core-free-icons/Megaphone01Icon"
import Menu01Icon from "@hugeicons/core-free-icons/Menu01Icon"
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon"
import MessagesSquareIcon from "@hugeicons/core-free-icons/MessagesSquareIcon"
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon"
import MinusSignCircleIcon from "@hugeicons/core-free-icons/MinusSignCircleIcon"
import MoreHorizontalIcon from "@hugeicons/core-free-icons/MoreHorizontalIcon"
import Notification01Icon from "@hugeicons/core-free-icons/Notification01Icon"
import OctagonAlertIcon from "@hugeicons/core-free-icons/OctagonAlertIcon"
import PackageIcon from "@hugeicons/core-free-icons/PackageIcon"
import PackageRemoveIcon from "@hugeicons/core-free-icons/PackageRemoveIcon"
import PanelLeftCloseIcon from "@hugeicons/core-free-icons/PanelLeftCloseIcon"
import PanelLeftOpenIcon from "@hugeicons/core-free-icons/PanelLeftOpenIcon"
import PanelRightIcon from "@hugeicons/core-free-icons/PanelRightIcon"
import PanelRightCloseIcon from "@hugeicons/core-free-icons/PanelRightCloseIcon"
import PanelRightOpenIcon from "@hugeicons/core-free-icons/PanelRightOpenIcon"
import PieChartIcon from "@hugeicons/core-free-icons/PieChartIcon"
import PinIcon from "@hugeicons/core-free-icons/PinIcon"
import PinOffIcon from "@hugeicons/core-free-icons/PinOffIcon"
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon"
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon"
import PreferenceHorizontalIcon from "@hugeicons/core-free-icons/PreferenceHorizontalIcon"
import PuzzleIcon from "@hugeicons/core-free-icons/PuzzleIcon"
import RefreshCcwIcon from "@hugeicons/core-free-icons/RefreshCcwIcon"
import RefreshCwIcon from "@hugeicons/core-free-icons/RefreshCwIcon"
import ReplaceIcon from "@hugeicons/core-free-icons/ReplaceIcon"
import Robot01Icon from "@hugeicons/core-free-icons/Robot01Icon"
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon"
import SearchRemoveIcon from "@hugeicons/core-free-icons/SearchRemoveIcon"
import SentIcon from "@hugeicons/core-free-icons/SentIcon"
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon"
import ShoppingBasket03Icon from "@hugeicons/core-free-icons/ShoppingBasket03Icon"
import SquareLock01Icon from "@hugeicons/core-free-icons/SquareLock01Icon"
import SquareLock02Icon from "@hugeicons/core-free-icons/SquareLock02Icon"
import SquareUnlock01Icon from "@hugeicons/core-free-icons/SquareUnlock01Icon"
import StarIcon from "@hugeicons/core-free-icons/StarIcon"
import StickyNote03Icon from "@hugeicons/core-free-icons/StickyNote03Icon"
import Store01Icon from "@hugeicons/core-free-icons/Store01Icon"
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon"
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon"
import TruckIcon from "@hugeicons/core-free-icons/TruckIcon"
import UndoIcon from "@hugeicons/core-free-icons/UndoIcon"
import Undo03Icon from "@hugeicons/core-free-icons/Undo03Icon"
import UnfoldMoreIcon from "@hugeicons/core-free-icons/UnfoldMoreIcon"
import Unlink02Icon from "@hugeicons/core-free-icons/Unlink02Icon"
import UserIcon from "@hugeicons/core-free-icons/UserIcon"
import ViewOffSlashIcon from "@hugeicons/core-free-icons/ViewOffSlashIcon"
import Wallet01Icon from "@hugeicons/core-free-icons/Wallet01Icon"
import WarehouseIcon from "@hugeicons/core-free-icons/WarehouseIcon"
import WifiOff01Icon from "@hugeicons/core-free-icons/WifiOff01Icon"

export type IconShapes = typeof Search01Icon
export type IconProps = ComponentProps<"svg">
export type Icon = ComponentType<IconProps>

/**
 * 12~16px에서도 또렷하도록 선 두께는 2가 기본이다. 이름을 주지 않은 아이콘은 화면 낭독기에서 숨긴다.
 * @hugeicons/react의 HugeiconsIcon은 안에 넣은 <title>을 버리므로 직접 그린다.
 */
function make(shapes: IconShapes): Icon {
  return function HugeIcon({ strokeWidth = 2, children, ...props }) {
    const named = props["aria-label"] || props["aria-labelledby"] || props.role
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden={named ? undefined : true} {...props}>
        {shapes.map(([tag, { key, ...attrs }]) => createElement(tag, { ...attrs, key, strokeWidth }))}
        {children}
      </svg>
    )
  }
}

export const ArrowDown = /* @__PURE__ */ make(ArrowDown02Icon)
export const ArrowLeft = /* @__PURE__ */ make(ArrowLeft02Icon)
export const ArrowRight = /* @__PURE__ */ make(ArrowRight02Icon)
export const ArrowUp = /* @__PURE__ */ make(ArrowUp02Icon)
export const ArrowUpCircle = /* @__PURE__ */ make(CircleArrowUp02Icon)
export const ArrowUpDown = /* @__PURE__ */ make(ArrowUpDownIcon)
export const ArrowUpRight = /* @__PURE__ */ make(ArrowUpRight01Icon)
export const AtSign = /* @__PURE__ */ make(AtIcon)
export const Bell = /* @__PURE__ */ make(Notification01Icon)
export const BookOpen = /* @__PURE__ */ make(BookOpen01Icon)
export const Bot = /* @__PURE__ */ make(Robot01Icon)
export const Calendar = /* @__PURE__ */ make(Calendar03Icon)
export const ChartPie = /* @__PURE__ */ make(PieChartIcon)
export const Check = /* @__PURE__ */ make(Tick02Icon)
export const ChevronDown = /* @__PURE__ */ make(ArrowDown01Icon)
export const ChevronLeft = /* @__PURE__ */ make(ArrowLeft01Icon)
export const ChevronRight = /* @__PURE__ */ make(ArrowRight01Icon)
export const ChevronUp = /* @__PURE__ */ make(ArrowUp01Icon)
export const ChevronsDown = /* @__PURE__ */ make(ArrowDownDoubleIcon)
export const ChevronsLeft = /* @__PURE__ */ make(ArrowLeftDoubleIcon)
export const ChevronsRight = /* @__PURE__ */ make(ArrowRightDoubleIcon)
export const ChevronsUp = /* @__PURE__ */ make(ArrowUpDoubleIcon)
export const ChevronsUpDown = /* @__PURE__ */ make(UnfoldMoreIcon)
export const Circle = /* @__PURE__ */ make(CircleIcon)
export const CircleAlert = /* @__PURE__ */ make(AlertCircleIcon)
export const CircleCheck = /* @__PURE__ */ make(CheckmarkCircle02Icon)
export const CircleEllipsis = /* @__PURE__ */ make(CircleEllipsisIcon)
export const CircleHelp = /* @__PURE__ */ make(HelpCircleIcon)
export const CircleMinus = /* @__PURE__ */ make(MinusSignCircleIcon)
export const CirclePlay = /* @__PURE__ */ make(PlayCircleIcon)
export const CircleX = /* @__PURE__ */ make(CancelCircleIcon)
export const ClipboardList = /* @__PURE__ */ make(Task01Icon)
export const Clock3 = /* @__PURE__ */ make(Clock01Icon)
export const Columns3 = /* @__PURE__ */ make(LayoutThreeColumnIcon)
export const Copy = /* @__PURE__ */ make(Copy01Icon)
export const CreditCard = /* @__PURE__ */ make(CreditCardIcon)
export const Database = /* @__PURE__ */ make(DatabaseIcon)
export const Ellipsis = /* @__PURE__ */ make(MoreHorizontalIcon)
export const ExternalLink = /* @__PURE__ */ make(LinkSquare02Icon)
export const EyeOff = /* @__PURE__ */ make(ViewOffSlashIcon)
export const FileSpreadsheet = /* @__PURE__ */ make(FileSpreadsheetIcon)
export const Folder = /* @__PURE__ */ make(Folder01Icon)
export const FolderOpen = /* @__PURE__ */ make(FolderOpenIcon)
export const FolderTree = /* @__PURE__ */ make(FolderTreeIcon)
export const Funnel = /* @__PURE__ */ make(FilterIcon)
export const Gift = /* @__PURE__ */ make(GiftIcon)
export const GripVertical = /* @__PURE__ */ make(DragDropVerticalIcon)
export const Home = /* @__PURE__ */ make(Home03Icon)
export const Image = /* @__PURE__ */ make(Image01Icon)
export const ImageOff = /* @__PURE__ */ make(ImageNotFound01Icon)
export const ImagePlus = /* @__PURE__ */ make(ImageAdd02Icon)
export const Images = /* @__PURE__ */ make(ImagesIcon)
export const Import = /* @__PURE__ */ make(ImportIcon)
export const Info = /* @__PURE__ */ make(InformationCircleIcon)
export const Layers = /* @__PURE__ */ make(Layers01Icon)
export const LayoutGrid = /* @__PURE__ */ make(DashboardSquare01Icon)
export const Link2 = /* @__PURE__ */ make(Link04Icon)
export const Loader2 = /* @__PURE__ */ make(LoaderCircleIcon)
export const Lock = /* @__PURE__ */ make(SquareLock02Icon)
export const LockKeyhole = /* @__PURE__ */ make(SquareLock01Icon)
export const LockKeyholeOpen = /* @__PURE__ */ make(SquareUnlock01Icon)
export const LogOut = /* @__PURE__ */ make(Logout03Icon)
export const Logs = /* @__PURE__ */ make(LeftToRightListBulletIcon)
export const Megaphone = /* @__PURE__ */ make(Megaphone01Icon)
export const Menu = /* @__PURE__ */ make(Menu01Icon)
export const MessageCircleQuestionMark = /* @__PURE__ */ make(BubbleChatQuestionIcon)
export const MessageSquareText = /* @__PURE__ */ make(Message01Icon)
export const MessagesSquare = /* @__PURE__ */ make(MessagesSquareIcon)
export const Minus = /* @__PURE__ */ make(MinusSignIcon)
export const OctagonAlert = /* @__PURE__ */ make(OctagonAlertIcon)
export const Package = /* @__PURE__ */ make(PackageIcon)
export const Package2 = /* @__PURE__ */ make(DeliveryBox01Icon)
export const PackageX = /* @__PURE__ */ make(PackageRemoveIcon)
// Hugeicons의 왼쪽 패널은 화살표가 이름과 반대라 서로 바꿔 쓴다.
export const PanelLeftClose = /* @__PURE__ */ make(PanelLeftOpenIcon)
export const PanelLeftOpen = /* @__PURE__ */ make(PanelLeftCloseIcon)
export const PanelRight = /* @__PURE__ */ make(PanelRightIcon)
export const PanelRightClose = /* @__PURE__ */ make(PanelRightCloseIcon)
export const PanelRightOpen = /* @__PURE__ */ make(PanelRightOpenIcon)
export const Pencil = /* @__PURE__ */ make(Edit02Icon)
export const Phone = /* @__PURE__ */ make(CallIcon)
export const Pin = /* @__PURE__ */ make(PinIcon)
export const PinOff = /* @__PURE__ */ make(PinOffIcon)
export const Plus = /* @__PURE__ */ make(PlusSignIcon)
export const Puzzle = /* @__PURE__ */ make(PuzzleIcon)
export const RefreshCcw = /* @__PURE__ */ make(RefreshCcwIcon)
export const RefreshCw = /* @__PURE__ */ make(RefreshCwIcon)
export const Replace = /* @__PURE__ */ make(ReplaceIcon)
export const RotateCcw = /* @__PURE__ */ make(UndoIcon)
export const Search = /* @__PURE__ */ make(Search01Icon)
export const SearchX = /* @__PURE__ */ make(SearchRemoveIcon)
export const Send = /* @__PURE__ */ make(SentIcon)
export const Settings = /* @__PURE__ */ make(Settings01Icon)
export const Settings2 = /* @__PURE__ */ make(PreferenceHorizontalIcon)
export const ShoppingBasket = /* @__PURE__ */ make(ShoppingBasket03Icon)
export const SlidersHorizontal = /* @__PURE__ */ make(FilterHorizontalIcon)
export const Star = /* @__PURE__ */ make(StarIcon)
export const StickyNote = /* @__PURE__ */ make(StickyNote03Icon)
export const Store = /* @__PURE__ */ make(Store01Icon)
export const Trash2 = /* @__PURE__ */ make(Delete02Icon)
export const TriangleAlert = /* @__PURE__ */ make(Alert02Icon)
export const Truck = /* @__PURE__ */ make(TruckIcon)
export const Undo2 = /* @__PURE__ */ make(Undo03Icon)
export const Unlink = /* @__PURE__ */ make(Unlink02Icon)
export const UserRound = /* @__PURE__ */ make(UserIcon)
export const Wallet = /* @__PURE__ */ make(Wallet01Icon)
export const Warehouse = /* @__PURE__ */ make(WarehouseIcon)
export const WifiOff = /* @__PURE__ */ make(WifiOff01Icon)
export const X = /* @__PURE__ */ make(Cancel01Icon)
export const Zap = /* @__PURE__ */ make(FlashIcon)
