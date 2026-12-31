/**
 * MDX globals registry — components available inside MDX without `import`.
 * Wired via `<Content components={components} />` in `[...slug].astro` and `hera/[...slug].astro`.
 */

import {
  Accordion,
  AccordionContent,
  AccordionGroup,
  AccordionTrigger,
} from "./components/ui/accordion";
import AgentLogos from "./components/AgentLogos.astro";
import AgentMark from "./components/AgentMark.astro";
import { Aside } from "./components/ui/aside";
import { Badge } from "./components/ui/badge";
import { Card } from "./components/ui/card";
import { CardGrid } from "./components/ui/card-grid";
import { CodeGroup } from "./components/ui/code-group";
import { CopyPrompt } from "./components/ui/copy-prompt";
import CopyUrl from "./components/CopyUrl.astro";
import { FileTree } from "./components/ui/file-tree";
import HeroAgentPrompt from "./components/HeroAgentPrompt.astro";
import { LinkButton } from "./components/ui/link-button";
import { LinkCard } from "./components/ui/link-card";
import { PackageManagers } from "./components/ui/package-managers";
import ProductMark from "./components/ProductMark.astro";
import Render from "./components/Render.astro";
import { Step, Steps } from "./components/ui/steps";
import { TabItem, Tabs } from "./components/ui/tabs";

export const components = {
  Accordion,
  AccordionContent,
  AccordionGroup,
  AccordionTrigger,
  AgentLogos,
  AgentMark,
  Aside,
  Badge,
  Card,
  CardGrid,
  CodeGroup,
  CopyPrompt,
  CopyUrl,
  FileTree,
  HeroAgentPrompt,
  LinkButton,
  LinkCard,
  PackageManagers,
  ProductMark,
  Render,
  Step,
  Steps,
  TabItem,
  Tabs,
};
