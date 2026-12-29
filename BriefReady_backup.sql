-- MySQL dump 10.13  Distrib 8.0.44, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: briefready
-- ------------------------------------------------------
-- Server version	8.0.44

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Dumping data for table `alembic_version`
--

LOCK TABLES `alembic_version` WRITE;
/*!40000 ALTER TABLE `alembic_version` DISABLE KEYS */;
INSERT INTO `alembic_version` VALUES ('0008_round3_features');
/*!40000 ALTER TABLE `alembic_version` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `ambiguities`
--

LOCK TABLES `ambiguities` WRITE;
/*!40000 ALTER TABLE `ambiguities` DISABLE KEYS */;
INSERT INTO `ambiguities` VALUES (1,1,6,'admin panel to manage things','and an admin panel to manage things','\'Manage things\' is vague and could mean products only, or inventory, delivery boys, coupons, and analytics.','Which exact actions must admins perform in phase 1?','critical','open','2026-12-28 19:17:18'),(2,1,NULL,'quickly','for our organic grocery brand quickly','\'Quickly\' is subjective and not a measurable launch deadline.','What target launch date or week count do you expect?','critical','open','2026-12-28 19:17:18'),(3,1,NULL,'modern e-commerce website','We need a modern e-commerce website','Visual expectations vary widely unless reference sites or brand guidelines are shared.','Can you share 2–3 reference storefronts whose style you like?','important','open','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `ambiguities` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `client_response_reconciliations`
--

LOCK TABLES `client_response_reconciliations` WRITE;
/*!40000 ALTER TABLE `client_response_reconciliations` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_response_reconciliations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `client_review_audit`
--

LOCK TABLES `client_review_audit` WRITE;
/*!40000 ALTER TABLE `client_review_audit` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_review_audit` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `client_review_decisions`
--

LOCK TABLES `client_review_decisions` WRITE;
/*!40000 ALTER TABLE `client_review_decisions` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_review_decisions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `client_review_responses`
--

LOCK TABLES `client_review_responses` WRITE;
/*!40000 ALTER TABLE `client_review_responses` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_review_responses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `client_reviews`
--

LOCK TABLES `client_reviews` WRITE;
/*!40000 ALTER TABLE `client_reviews` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_reviews` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `clients`
--

LOCK TABLES `clients` WRITE;
/*!40000 ALTER TABLE `clients` DISABLE KEYS */;
INSERT INTO `clients` VALUES (2,3,'GreenLeaf Organics (Sample Client)','sample-client@greenleaf.example','2026-12-28 19:17:18','+919876543210'),(3,3,'E2E Test Clinic','e2e@clinic.example','2026-12-28 19:21:04','+919876543210'),(4,3,'Temp Clinic',NULL,'2026-12-28 19:24:17',NULL),(5,3,'Temp Audit Client',NULL,'2026-12-28 19:59:07',NULL),(6,3,'Northstar Dental (Temp E2E)','e2e-dental@example.com','2026-12-28 20:04:51','+919876543210'),(7,3,'Dr. Mehta','mehta@example.com','2026-12-28 20:36:24',NULL),(8,3,'CrustCraft','ops@example.com','2026-12-28 20:36:24',NULL),(9,3,'PulseFit','ops@pulsefit.example','2026-12-29 13:19:01',NULL);
/*!40000 ALTER TABLE `clients` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `important_decisions`
--

LOCK TABLES `important_decisions` WRITE;
/*!40000 ALTER TABLE `important_decisions` DISABLE KEYS */;
INSERT INTO `important_decisions` VALUES (1,1,'Confirm phase-1 admin capabilities','Decide whether admin panel covers products & orders only, or includes stock alerts and discount codes.','Drives database schema complexity and 20–40% of development effort.','critical','pending','2026-12-28 19:17:18'),(2,1,'Select authentication method','Decide between email/password login, phone OTP, or Google sign-in.','OTP adds SMS provider costs and compliance steps.','important','pending','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `important_decisions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `missing_information`
--

LOCK TABLES `missing_information` WRITE;
/*!40000 ALTER TABLE `missing_information` DISABLE KEYS */;
INSERT INTO `missing_information` VALUES (1,1,'Payment gateway selection','Gateway account, transaction fees, UPI/card/COD preferences are unspecified.','Payments','critical','Which payment gateway and payment methods (UPI, cards, Cash on Delivery) do you want in phase 1?','open','2026-12-28 19:17:18'),(2,1,'Product catalog size & content owner','Number of SKUs, product photos, descriptions, and who uploads initial catalog data are unknown.','Content','important','Roughly how many products will you launch with, and will your team provide product photos and descriptions?','open','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `missing_information` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `notification_logs`
--

LOCK TABLES `notification_logs` WRITE;
/*!40000 ALTER TABLE `notification_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `notification_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `project_blueprints`
--

LOCK TABLES `project_blueprints` WRITE;
/*!40000 ALTER TABLE `project_blueprints` DISABLE KEYS */;
INSERT INTO `project_blueprints` VALUES (1,2,1,1,'Launch an online storefront for organic groceries with customer checkout, login, order tracking, and basic admin management.','E-Commerce Web Application','[{\"id\": \"scr-home\", \"name\": \"Home Page\", \"status\": \"proposed\", \"purpose\": \"Primary entry point introducing the offering and guiding users into the core workflow.\", \"sections\": [{\"label\": \"Header & navigation\", \"status\": \"proposed\"}, {\"label\": \"Hero introduction\", \"status\": \"proposed\"}, {\"label\": \"Key highlights\", \"status\": \"proposed\"}, {\"label\": \"Footer\", \"status\": \"proposed\"}], \"template\": \"home\", \"interactions\": [\"Navigate to main workflow\", \"Open sign-in if enabled\"], \"functionality\": [\"Navigation bar\", \"Primary value proposition\", \"Call to action to core flow\"], \"unresolved_questions\": [], \"evidence_or_reasoning\": \"Proposed entry screen for E-Commerce Web Application. Specific layout and copy are not approved by the client.\", \"related_requirement_ids\": []}, {\"id\": \"scr-listing\", \"name\": \"Product Listing\", \"status\": \"proposed\", \"purpose\": \"Allow visitors to browse, search, and filter available products.\", \"sections\": [{\"label\": \"Search & category filters\", \"status\": \"proposed\"}, {\"label\": \"Product grid cards\", \"status\": \"proposed\"}, {\"label\": \"Pagination controls\", \"status\": \"proposed\"}], \"template\": \"listing\", \"interactions\": [\"Filter by category\", \"Open product detail\"], \"functionality\": [\"Search & filter bar\", \"Product grid\", \"Basic sorting\"], \"unresolved_questions\": [\"Which product categories and filter attributes are required?\"], \"evidence_or_reasoning\": \"Proposed supporting screen derived from e-commerce project objective.\", \"related_requirement_ids\": [1, 2]}, {\"id\": \"scr-detail\", \"name\": \"Product Detail\", \"status\": \"proposed\", \"purpose\": \"Present product images, description, price, and purchase action.\", \"sections\": [{\"label\": \"Image preview area\", \"status\": \"proposed\"}, {\"label\": \"Description & pricing\", \"status\": \"proposed\"}, {\"label\": \"Primary action button\", \"status\": \"proposed\"}], \"template\": \"detail\", \"interactions\": [\"Select variant if applicable\", \"Add item to cart\"], \"functionality\": [\"Product image gallery\", \"Description & price\", \"Add to cart button\"], \"unresolved_questions\": [\"Are product variants (size/color) or stock counts needed?\"], \"evidence_or_reasoning\": \"Proposed standard e-commerce screen — individual features require client confirmation.\", \"related_requirement_ids\": [1, 2]}, {\"id\": \"scr-auth\", \"name\": \"Login & Registration\", \"status\": \"confirmed\", \"purpose\": \"Allow authorized users to sign in securely to protected functionality.\", \"sections\": [{\"label\": \"Login form\", \"status\": \"confirmed\"}, {\"label\": \"Registration option\", \"status\": \"proposed\"}, {\"label\": \"Forgot password link\", \"status\": \"proposed\"}], \"template\": \"auth\", \"interactions\": [\"Submit credentials\", \"Switch to create account\"], \"functionality\": [\"Email & password login\", \"Account registration\", \"Password reset (proposed)\"], \"unresolved_questions\": [\"Should users self-register or be invite-only? Is social login needed?\"], \"evidence_or_reasoning\": \"Proposed authentication screen supporting requested user login functionality.\", \"related_requirement_ids\": [4]}, {\"id\": \"scr-cart-checkout\", \"name\": \"Cart & Checkout\", \"status\": \"needs_clarification\", \"purpose\": \"Summarize selected items and complete payment flow with the chosen provider.\", \"sections\": [{\"label\": \"Order summary\", \"status\": \"proposed\"}, {\"label\": \"Billing details form\", \"status\": \"proposed\"}, {\"label\": \"Payment options step\", \"status\": \"needs_clarification\"}], \"template\": \"checkout\", \"interactions\": [\"Update quantities\", \"Confirm payment method\", \"Place order\"], \"functionality\": [\"Order summary\", \"Customer details\", \"Payment provider step\"], \"unresolved_questions\": [\"Which payment provider should be integrated? Are taxes/coupons required?\"], \"evidence_or_reasoning\": \"Proposed screen justified by payment/e-commerce requirement; exact checkout fields and provider remain unconfirmed.\", \"related_requirement_ids\": [2, 3, 7]}, {\"id\": \"scr-admin\", \"name\": \"Admin Panel\", \"status\": \"needs_clarification\", \"purpose\": \"Operational console for authorized staff to manage project records.\", \"sections\": [{\"label\": \"Admin navigation rail\", \"status\": \"proposed\"}, {\"label\": \"Summary overview\", \"status\": \"proposed\"}, {\"label\": \"Management table (features TBD)\", \"status\": \"needs_clarification\"}], \"template\": \"admin\", \"interactions\": [\"Review records\", \"Update statuses\"], \"functionality\": [\"Overview metrics\", \"Manage core records (scope TBD)\", \"Role-protected access\"], \"unresolved_questions\": [\"What specific data and actions should admins manage in Phase 1?\"], \"evidence_or_reasoning\": \"Admin panel mentioned without defining exact modules. Never assumes inventory, analytics, or employee management.\", \"related_requirement_ids\": [4, 6]}]','[{\"name\": \"Customer\", \"origin\": \"explicitly_requested\", \"description\": \"Role referenced in project analysis (matched in request wording).\", \"evidence_note\": \"Matched client wording\"}, {\"name\": \"Admin\", \"origin\": \"explicitly_requested\", \"description\": \"Role referenced in project analysis (matched in request wording).\", \"evidence_note\": \"Matched client wording\"}, {\"name\": \"Guest / Visitor\", \"origin\": \"proposed\", \"description\": \"Unauthenticated visitor browsing public screens.\", \"evidence_note\": \"Proposed default role — confirm if site is private/invite-only.\"}]','[{\"name\": \"Catalog & Discovery\", \"note\": \"1 linked requirement(s)\", \"status\": \"confirmed\", \"requirement_ids\": [1], \"requirement_titles\": [\"Product browsing by category\"]}, {\"name\": \"Checkout & Cart\", \"note\": \"1 linked requirement(s)\", \"status\": \"confirmed\", \"requirement_ids\": [2], \"requirement_titles\": [\"Shopping cart functionality\"]}, {\"name\": \"Payments & Billing\", \"note\": \"2 linked requirement(s)\", \"status\": \"needs_clarification\", \"requirement_ids\": [3, 7], \"requirement_titles\": [\"Online payment options\", \"Payment gateway provider & methods\"]}, {\"name\": \"Authentication & Roles\", \"note\": \"1 linked requirement(s)\", \"status\": \"confirmed\", \"requirement_ids\": [4], \"requirement_titles\": [\"User authentication & login\"]}, {\"name\": \"Orders & Fulfillment\", \"note\": \"2 linked requirement(s)\", \"status\": \"needs_clarification\", \"requirement_ids\": [5, 8], \"requirement_titles\": [\"Order tracking\", \"Delivery zones & shipping rules\"]}, {\"name\": \"Admin Panel\", \"note\": \"1 linked requirement(s)\", \"status\": \"needs_clarification\", \"requirement_ids\": [6], \"requirement_titles\": [\"Admin panel management\"]}]','[{\"id\": \"jrn-buyer\", \"name\": \"Customer Purchase Flow\", \"role\": \"Guest → Customer\", \"steps\": [{\"title\": \"Visit Homepage\", \"status\": \"proposed\", \"explanation\": \"Land on entry page and view featured categories.\", \"step_number\": 1, \"unresolved_decision\": null, \"related_requirement_ids\": []}, {\"title\": \"Browse Products\", \"status\": \"proposed\", \"explanation\": \"Search and filter product catalog.\", \"step_number\": 2, \"unresolved_decision\": null, \"related_requirement_ids\": []}, {\"title\": \"View Product Detail\", \"status\": \"proposed\", \"explanation\": \"Inspect description, imagery, and pricing.\", \"step_number\": 3, \"unresolved_decision\": null, \"related_requirement_ids\": []}, {\"title\": \"Login / Register\", \"status\": \"confirmed\", \"explanation\": \"Sign in before checkout or order tracking.\", \"step_number\": 4, \"unresolved_decision\": null, \"related_requirement_ids\": []}, {\"title\": \"Checkout & Payment\", \"status\": \"needs_clarification\", \"explanation\": \"Complete order using chosen payment provider.\", \"step_number\": 5, \"unresolved_decision\": \"Payment gateway selection\", \"related_requirement_ids\": []}], \"status\": \"needs_clarification\"}, {\"id\": \"jrn-admin\", \"name\": \"Admin Management Flow\", \"role\": \"Administrator\", \"steps\": [{\"title\": \"Admin Sign-In\", \"status\": \"proposed\", \"explanation\": \"Authenticate with authorized staff credentials.\", \"step_number\": 1, \"unresolved_decision\": null, \"related_requirement_ids\": []}, {\"title\": \"Open Admin Panel\", \"status\": \"needs_clarification\", \"explanation\": \"Inspect operational overview.\", \"step_number\": 2, \"unresolved_decision\": \"Exact admin modules & permissions not defined\", \"related_requirement_ids\": []}, {\"title\": \"Perform Action\", \"status\": \"needs_clarification\", \"explanation\": \"Manage records once Phase 1 admin scope is agreed.\", \"step_number\": 3, \"unresolved_decision\": \"CRUD actions and reporting scope\", \"related_requirement_ids\": []}], \"status\": \"needs_clarification\"}]','Generated from Analysis v1 and 4 scope item(s).','2026-12-28 19:17:18','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `project_blueprints` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `project_brief_audit`
--

LOCK TABLES `project_brief_audit` WRITE;
/*!40000 ALTER TABLE `project_brief_audit` DISABLE KEYS */;
/*!40000 ALTER TABLE `project_brief_audit` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `project_briefs`
--

LOCK TABLES `project_briefs` WRITE;
/*!40000 ALTER TABLE `project_briefs` DISABLE KEYS */;
/*!40000 ALTER TABLE `project_briefs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `project_estimations`
--

LOCK TABLES `project_estimations` WRITE;
/*!40000 ALTER TABLE `project_estimations` DISABLE KEYS */;
INSERT INTO `project_estimations` VALUES (1,2,1,3,1,'INR',1200.00,6.00,20.00,100.10,136.80,169.56,17,23,29,120120.00,164160.00,203472.00,'Moderate','Moderate','[{\"items\": [{\"basis\": \"Standard interactive feature with CRUD/validation (10h baseline).\", \"title\": \"Product browsing by category\", \"hours_low\": 9.0, \"base_hours\": 10.0, \"complexity\": \"Medium\", \"hours_high\": 11.5, \"classification\": \"confirmed\", \"hours_expected\": 10.0, \"is_high_effort\": false, \"requirement_id\": 1}], \"hours_low\": 9.0, \"complexity\": \"Low\", \"hours_high\": 11.5, \"item_count\": 1, \"module_name\": \"Catalog & Discovery\", \"cost_expected\": 12000.0, \"hours_expected\": 10.0, \"is_manually_adjusted\": false}, {\"items\": [{\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Shopping cart functionality\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 2}], \"hours_low\": 16.2, \"complexity\": \"Medium\", \"hours_high\": 20.7, \"item_count\": 1, \"module_name\": \"Checkout & Cart\", \"cost_expected\": 21600.0, \"hours_expected\": 18.0, \"is_manually_adjusted\": false}, {\"items\": [{\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Online payment options\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 3}], \"hours_low\": 16.2, \"complexity\": \"Medium\", \"hours_high\": 20.7, \"item_count\": 1, \"module_name\": \"Payments & Billing\", \"cost_expected\": 21600.0, \"hours_expected\": 18.0, \"is_manually_adjusted\": false}, {\"items\": [{\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"User authentication & login\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 4}], \"hours_low\": 16.2, \"complexity\": \"Medium\", \"hours_high\": 20.7, \"item_count\": 1, \"module_name\": \"Authentication & Roles\", \"cost_expected\": 21600.0, \"hours_expected\": 18.0, \"is_manually_adjusted\": false}, {\"items\": [{\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Order tracking\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 5}], \"hours_low\": 16.2, \"complexity\": \"Medium\", \"hours_high\": 20.7, \"item_count\": 1, \"module_name\": \"Orders & Fulfillment\", \"cost_expected\": 21600.0, \"hours_expected\": 18.0, \"is_manually_adjusted\": false}, {\"items\": [{\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Admin panel management\", \"hours_low\": 15.3, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 27.0, \"classification\": \"unclear\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 6}], \"hours_low\": 15.3, \"complexity\": \"Medium\", \"hours_high\": 27.0, \"item_count\": 1, \"module_name\": \"Admin Panel\", \"cost_expected\": 21600.0, \"hours_expected\": 18.0, \"is_manually_adjusted\": false}, {\"items\": [{\"basis\": \"Standard project foundation and MySQL/deployment setup allowance (6h).\", \"title\": \"Architecture setup, database & environment\", \"hours_low\": 5.0, \"base_hours\": 6.0, \"complexity\": \"Low\", \"hours_high\": 8.0, \"classification\": \"confirmed\", \"hours_expected\": 6.0, \"is_high_effort\": false, \"requirement_id\": null}, {\"basis\": \"Standard end-to-end verification and production release allowance (8h).\", \"title\": \"Testing, QA & deployment handoff\", \"hours_low\": 6.0, \"base_hours\": 8.0, \"complexity\": \"Medium\", \"hours_high\": 12.0, \"classification\": \"confirmed\", \"hours_expected\": 8.0, \"is_high_effort\": false, \"requirement_id\": null}], \"hours_low\": 11.0, \"complexity\": \"Medium\", \"hours_high\": 20.0, \"item_count\": 2, \"module_name\": \"Setup, QA & Deployment\", \"cost_expected\": 16800.0, \"hours_expected\": 14.0, \"is_manually_adjusted\": false}]','[{\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Shopping cart functionality\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 2}, {\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Online payment options\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 3}, {\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"User authentication & login\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 4}, {\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Order tracking\", \"hours_low\": 16.2, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 20.7, \"classification\": \"confirmed\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 5}, {\"basis\": \"Significant backend, external integration, or multi-state logic (18h baseline).\", \"title\": \"Admin panel management\", \"hours_low\": 15.3, \"base_hours\": 18.0, \"complexity\": \"High\", \"hours_high\": 27.0, \"classification\": \"unclear\", \"hours_expected\": 18.0, \"is_high_effort\": true, \"requirement_id\": 6}]','[\"Working pace assumes 6.00 productive engineering hours per working day.\", \"Expected & High totals include a 20.00% contingency buffer for reviews, revisions, and edge cases.\", \"Estimates cover software development only; third-party SaaS fees, domains, hosting, and paid APIs are excluded.\", \"Missing information is never silently assumed into confirmed scope hours.\"]','[\"Missing information excluded from baseline hours: \\\"Payment gateway provider & methods\\\" — confirm details before quoting.\", \"Missing information excluded from baseline hours: \\\"Delivery zones & shipping rules\\\" — confirm details before quoting.\", \"3 open ambiguity flag(s) may widen delivery effort until clarified.\", \"2 open missing-information question(s) are NOT counted as confirmed scope.\"]','Indicative bottom-up estimate derived deterministically from saved requirements using a transparent complexity rubric (Low: 6h, Medium: 10h, High: 18h, Very High: 28h), classification-based uncertainty bands (Confirmed: 0.90–1.15×, Review: 0.90–1.30×, Unclear: 0.85–1.50×), a standard Setup/QA module (14h), and a user-configurable contingency buffer.',0,NULL,'2026-12-28 19:17:18','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `project_estimations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `project_risks`
--

LOCK TABLES `project_risks` WRITE;
/*!40000 ALTER TABLE `project_risks` DISABLE KEYS */;
INSERT INTO `project_risks` VALUES (1,2,1,6,'Admin panel management (unclear)','Admin Panel','Mentioned verbatim, but \'manage things\' does not define specific admin modules.','Derived from Analysis v1 requirement.',3,4,3,36,'high','Clarify with client before locking brief baseline.','open','derived','req-6','2026-12-28 19:17:18','2026-12-28 19:17:18'),(2,2,1,7,'Payment gateway provider & methods (missing)','Payments & Billing','Not mentioned in the original request; cannot be assumed.','Derived from Analysis v1 requirement.',4,5,3,60,'critical','Clarify with client before locking brief baseline.','open','derived','req-7','2026-12-28 19:17:18','2026-12-28 19:17:18'),(3,2,1,8,'Delivery zones & shipping rules (missing)','Orders & Fulfillment','Not mentioned in the original request; needed for accurate quote.','Derived from Analysis v1 requirement.',4,5,3,60,'critical','Clarify with client before locking brief baseline.','open','derived','req-8','2026-12-28 19:17:18','2026-12-28 19:17:18'),(4,2,1,6,'Ambiguous term: \"admin panel to manage things\"','Ambiguity','\'Manage things\' is vague and could mean products only, or inventory, delivery boys, coupons, and analytics.','Suggested question: Which exact actions must admins perform in phase 1?',4,4,2,32,'high','Which exact actions must admins perform in phase 1?','open','derived','amb-1','2026-12-28 19:17:18','2026-12-28 19:17:18'),(5,2,1,NULL,'Ambiguous term: \"quickly\"','Ambiguity','\'Quickly\' is subjective and not a measurable launch deadline.','Suggested question: What target launch date or week count do you expect?',4,4,2,32,'high','What target launch date or week count do you expect?','open','derived','amb-2','2026-12-28 19:17:18','2026-12-28 19:17:18'),(6,2,1,NULL,'Ambiguous term: \"modern e-commerce website\"','Ambiguity','Visual expectations vary widely unless reference sites or brand guidelines are shared.','Suggested question: Can you share 2–3 reference storefronts whose style you like?',3,4,2,24,'medium','Can you share 2–3 reference storefronts whose style you like?','open','derived','amb-3','2026-12-28 19:17:18','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `project_risks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `projects`
--

LOCK TABLES `projects` WRITE;
/*!40000 ALTER TABLE `projects` DISABLE KEYS */;
INSERT INTO `projects` VALUES (2,'DEMO-GLF01',3,2,'GreenLeaf Organic Storefront (Sample)','E-Commerce','We need a modern e-commerce website for our organic grocery brand quickly. Customers should be able to browse products by category, add items to a cart, and pay with online payment options. We also want user login, order tracking, and an admin panel to manage things. A clean mobile-friendly design is important. Do not include a native mobile app in this phase.','2027-02-11',NULL,'INR','Sample demo workspace project seeded so judges can inspect all 8 modules immediately.','Intake Captured','2026-12-28 19:17:18','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `projects` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `refresh_tokens`
--

LOCK TABLES `refresh_tokens` WRITE;
/*!40000 ALTER TABLE `refresh_tokens` DISABLE KEYS */;
INSERT INTO `refresh_tokens` VALUES (1,1,'420d70f8-bdb7-47f3-a0c4-73b380a388a9','b232eaa027bed1796713f8266919d11ceb90ac7308a61d1ef0d25cbedb5b9199','2026-12-31 02:27:52',NULL,'2026-12-24 07:57:51'),(3,3,'e47ca77d-db6a-4aa5-9988-247630820373','a6cb2bf04c04b8372122720d380634698634e050bcea20d2b3c6158ec5d76e4e','2027-01-04 13:51:05',NULL,'2026-12-28 19:21:04'),(4,3,'a26c6d11-c888-4399-bd31-623ab0021b99','1a5f17c720109d8da16638fc1eb90b633f0b7ecb891d34a63e222852cd71ffe2','2027-01-04 13:54:17',NULL,'2026-12-28 19:24:17'),(5,3,'af868370-9c0b-4a1a-a9c7-68b27a188ce0','2544a7e1914de55047b116cedd98645f28a4a2055923ed1876887811751866be','2027-01-04 14:29:07',NULL,'2026-12-28 19:59:06'),(6,3,'a32a5606-f577-469c-99d8-6d5f49c24434','b208beae366211c96a9c3aac525540662f458d93b25cf0d9af74990013e689ff','2027-01-04 14:34:52',NULL,'2026-12-28 20:04:51'),(7,3,'732846f6-9429-44ee-9d45-904fc1a3b369','14330f1c4399312b76ed212bef6bc23398b5c325537aff0b900276ded09b5367','2027-01-04 14:37:54','2026-12-28 14:38:04','2026-12-28 20:07:53'),(8,3,'8864e51a-74b9-49b7-84ad-9f247f756642','a23a6969ee27a6f6b0e22dcf548336b93ed04f16d0b067feb0f1cee782220e90','2027-01-04 14:38:04',NULL,'2026-12-28 20:08:04'),(9,3,'cb18b57e-cb21-471c-a1f5-ba7d710d9594','1dce7bfeeb670d28e2ac799288bdf745fd196b935c63e1276d28613469793c20','2027-01-04 15:06:24',NULL,'2026-12-28 20:36:24'),(10,3,'a9cc02cb-91ef-4094-8f3b-ff614bb7d053','12e853077b7af4c3ad716c52ed55eb68e2e971ed81dcd645a720192bf244895a','2027-01-04 15:06:57',NULL,'2026-12-28 20:36:56'),(11,3,'cb6b08a0-a10f-47b2-8633-248f294240fb','548e21193ea9a25aa13966843b1bfcb58680c6c7325d7a1675437eed5f893ec3','2027-01-04 15:07:36',NULL,'2026-12-28 20:37:35'),(12,3,'30e1bbaa-33a3-4b8b-bff4-2edbe805faa0','2b2ca820241006a7470b6dd5ea296b56b8b83e56ca04001c533288ce92a5ab3d','2027-01-04 15:11:12',NULL,'2026-12-28 20:41:12'),(13,3,'f7be00e8-0f85-45b5-aaeb-413bd6add1ed','766e4b405063807c69d418396216a5cc487a5615588f148c4bf65d895be536b6','2027-01-05 07:49:01',NULL,'2026-12-29 13:19:00');
/*!40000 ALTER TABLE `refresh_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `requirement_analyses`
--

LOCK TABLES `requirement_analyses` WRITE;
/*!40000 ALTER TABLE `requirement_analyses` DISABLE KEYS */;
INSERT INTO `requirement_analyses` VALUES (1,2,1,'Launch an online storefront for organic groceries with customer checkout, login, order tracking, and basic admin management.','E-Commerce Web Application',NULL,'missing',NULL,'missing','[\"Product catalogue by category\", \"Shopping cart & checkout\", \"Customer account / login\", \"Order tracking page\", \"Admin panel\"]','[\"Customer\", \"Admin\"]','[\"Modern design\", \"Clean mobile-friendly design\"]','[\"Online payment options\"]','[\"Responsive e-commerce web application\"]','[]','[]','[]','[\"No native mobile app in this phase\"]','completed','seeded_sample','demo-seed-v1','2026-12-28 19:17:18','2026-12-28 19:17:18','en');
/*!40000 ALTER TABLE `requirement_analyses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `requirement_reviews`
--

LOCK TABLES `requirement_reviews` WRITE;
/*!40000 ALTER TABLE `requirement_reviews` DISABLE KEYS */;
/*!40000 ALTER TABLE `requirement_reviews` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `requirements`
--

LOCK TABLES `requirements` WRITE;
/*!40000 ALTER TABLE `requirements` DISABLE KEYS */;
INSERT INTO `requirements` VALUES (1,1,'Product browsing by category','Customers can browse organic grocery products grouped by category.','Catalog & Discovery','confirmed','browse products by category','Explicitly stated in the original client request.','approved','2026-12-28 19:17:18','2026-12-28 19:17:18'),(2,1,'Shopping cart functionality','Customers can add selected products to a shopping cart before checkout.','Checkout & Cart','confirmed','add items to a cart','Explicitly stated in the original client request.','pending_review','2026-12-28 19:17:18','2026-12-28 19:17:18'),(3,1,'Online payment options','Support online payment processing during checkout (provider not specified yet).','Payments & Billing','confirmed','online payment options','Explicitly requested; specific gateway remains a missing detail.','pending_review','2026-12-28 19:17:18','2026-12-28 19:17:18'),(4,1,'User authentication & login','Allow customers to log in to manage their account and view orders.','Authentication & Roles','confirmed','user login','Explicitly stated in the original client request.','pending_review','2026-12-28 19:17:18','2026-12-28 19:17:18'),(5,1,'Order tracking','Customers can track the status of placed orders.','Orders & Fulfillment','confirmed','order tracking','Explicitly stated in the original client request.','pending_review','2026-12-28 19:17:18','2026-12-28 19:17:18'),(6,1,'Admin panel management','Provide an admin panel, though exact capabilities (inventory, coupons, reports) are unspecified.','Admin Panel','unclear','admin panel to manage things','Mentioned verbatim, but \'manage things\' does not define specific admin modules.','needs_clarification','2026-12-28 19:17:18','2026-12-28 19:17:18'),(7,1,'Payment gateway provider & methods','Specific gateway (e.g., Razorpay, Stripe) and supported methods (UPI, cards, COD) are missing.','Payments & Billing','missing',NULL,'Not mentioned in the original request; cannot be assumed.','pending_review','2026-12-28 19:17:18','2026-12-28 19:17:18'),(8,1,'Delivery zones & shipping rules','No details on serviceable pin codes, delivery charges, or courier integration.','Orders & Fulfillment','missing',NULL,'Not mentioned in the original request; needed for accurate quote.','pending_review','2026-12-28 19:17:18','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `requirements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `scope_audit_history`
--

LOCK TABLES `scope_audit_history` WRITE;
/*!40000 ALTER TABLE `scope_audit_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `scope_audit_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `scope_change_audit`
--

LOCK TABLES `scope_change_audit` WRITE;
/*!40000 ALTER TABLE `scope_change_audit` DISABLE KEYS */;
/*!40000 ALTER TABLE `scope_change_audit` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `scope_change_estimates`
--

LOCK TABLES `scope_change_estimates` WRITE;
/*!40000 ALTER TABLE `scope_change_estimates` DISABLE KEYS */;
/*!40000 ALTER TABLE `scope_change_estimates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `scope_change_impacts`
--

LOCK TABLES `scope_change_impacts` WRITE;
/*!40000 ALTER TABLE `scope_change_impacts` DISABLE KEYS */;
/*!40000 ALTER TABLE `scope_change_impacts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `scope_change_items`
--

LOCK TABLES `scope_change_items` WRITE;
/*!40000 ALTER TABLE `scope_change_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `scope_change_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `scope_change_requests`
--

LOCK TABLES `scope_change_requests` WRITE;
/*!40000 ALTER TABLE `scope_change_requests` DISABLE KEYS */;
/*!40000 ALTER TABLE `scope_change_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `scope_items`
--

LOCK TABLES `scope_items` WRITE;
/*!40000 ALTER TABLE `scope_items` DISABLE KEYS */;
INSERT INTO `scope_items` VALUES (1,2,1,NULL,'Product catalogue & cart checkout','Category browsing, cart, and order placement flow.','confirmed_scope','Core Storefront','browse products by category, add items to a cart','client_request','accepted_working','evidence_unavailable','2026-12-28 19:17:18','2026-12-28 19:17:18'),(2,2,1,NULL,'Admin panel scope','Exact admin features await client confirmation.','unclear_scope','Admin','admin panel to manage things','client_request','needs_clarification','evidence_unavailable','2026-12-28 19:17:18','2026-12-28 19:17:18'),(3,2,1,NULL,'Single-vendor phase 1 assumption','Assumes one organic brand store rather than a multi-vendor marketplace.','proposed_assumption','Architecture',NULL,'freelancer','pending_review','evidence_unavailable','2026-12-28 19:17:18','2026-12-28 19:17:18'),(4,2,1,NULL,'Native iOS / Android mobile apps','Explicitly excluded from phase 1 per client message.','explicitly_excluded','Platforms','Do not include a native mobile app in this phase.','client_request','accepted_working','evidence_unavailable','2026-12-28 19:17:18','2026-12-28 19:17:18');
/*!40000 ALTER TABLE `scope_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'Priya Sharma','priya1234@gmail.com','$2b$12$lMOQv1SaDhNITZB6dFEMcuCFlgGvk.SORLxk6X124n.UVX2mumwsC','freelancer',1,'2026-12-24 07:57:51','2026-12-24 07:57:51',0),(3,'Judge Demo Workspace','demo@briefready.app','$2b$12$aL4WLXSwfSorV8.myaVzrO1qVYbsTREt3Xzyl.fWiZBBTIW/rZCyW','demo',1,'2026-12-28 19:17:18','2026-12-28 19:17:18',1);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-29 14:30:15
