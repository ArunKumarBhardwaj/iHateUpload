import { Blocks, CodeXml, Files, FileText, Film, Images, type LucideIcon } from "lucide-react";

import type { FolderId } from "@/lib/tool-folders";

export const FOLDER_ICON: Record<FolderId, LucideIcon> = { pdf: FileText, images: Images, media: Film, files: Files, utilities: Blocks, text: CodeXml };
