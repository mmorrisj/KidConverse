# Overview

StudyBuddy AI is a child-safe educational chat application designed for students in grades K-8. The platform provides a secure learning environment where children can ask homework questions and receive educational assistance through an AI-powered chat interface. The application emphasizes safety with built-in content filtering and focuses exclusively on educational content across all school subjects.

## Key Features

- **User Registration**: Collects student name, email, parent email, and grade for personalized AI responses
- **Personalized AI Responses**: AI adapts language and content based on the student's grade level
- **Chat Interface**: Modern, child-friendly chat interface with message history
- **Daily Email Summaries**: Automated daily email summaries of chat sessions sent to each student's parent email
- **Image Upload Support**: Students can upload images for homework help with multimodal AI
- **Content Safety**: OpenAI moderation on student input and AI output; flagged messages are surfaced in the parent email
- **Chat Pictures**: The tutor can draw six kinds of math picture inside a reply
- **Parent PIN**: Optional household PIN (`PARENT_PIN`) required to register or edit a profile
- **Docker Deployment**: Optimized for Raspberry Pi ARM architecture deployment
- **PostgreSQL Database**: Persistent storage for users, chats, and messages

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture

The client-side is built with **React 18** using **TypeScript** and follows a modern component-based architecture:

- **Routing**: Uses `wouter` for lightweight client-side routing
- **State Management**: Leverages React Query (`@tanstack/react-query`) for server state management and caching
- **UI Framework**: Implements Shadcn/UI components built on Radix UI primitives for accessibility
- **Styling**: Uses Tailwind CSS with custom design tokens and CSS variables for theming
- **Build System**: Vite for fast development and optimized production builds

## Backend Architecture

The server follows a **REST API** pattern built with **Express.js**:

- **Framework**: Express.js with TypeScript for type safety
- **Database Layer**: Drizzle ORM for type-safe database operations
- **Storage Strategy**: Implements an abstraction layer (`IStorage` interface); PostgreSQL when `DATABASE_URL` is set, in-memory otherwise
- **API Design**: RESTful endpoints for chat and message management
- **Request Logging**: Custom middleware for API request/response logging

## Data Storage Solutions

- **Database**: PostgreSQL using Drizzle ORM (`pg` driver)
- **Schema Design**: Main entities (see `shared/schema.ts`):
  - Users (id, name, email, parentEmail, grade, createdAt)
  - Chats (id, title, userId, timestamps)
  - Messages (id, chatId, content, role, imageUrl, flagged, flagReason, createdAt)
  - SOL standards, assessment items and assessment attempts
- **Migration System**: `npm run db:push` (Drizzle Kit) applies schema changes

## User Management and Registration

- **User Registration System**: Registration flow collecting name, email, parent email, and grade; a profile can be edited later at `/profile`
- **Local Storage Authentication**: User sessions maintained via localStorage for seamless experience
- **User-Specific Content**: Each user has personalized chat history and AI interactions
- **Email Integration**: Parents receive daily summaries of their child's learning sessions via email

## Safety and Content Filtering

- **AI Safety Layer**: Implements a child-specific Socratic system prompt (model set by `OPENAI_CHAT_MODEL`, default gpt-6-luna)
- **Content Filtering**: Built-in safety mechanisms to ensure educational focus
- **Input Validation**: Zod schema validation for all API requests
- **Educational Scope**: Restricts conversations to homework and academic topics

## Development and Build Pipeline

- **Development**: Hot reload with Vite and Express integration
- **Type Safety**: Comprehensive TypeScript configuration across client and server
- **Code Organization**: Monorepo structure with shared types and schemas
- **Build Process**: Separate client (Vite) and server (esbuild) build processes
- **Docker Deployment**: Multi-stage Docker build optimized for ARM architecture (Raspberry Pi)
- **Health Monitoring**: Built-in health check endpoint at `/health` for container orchestration

# External Dependencies

## Core Framework Dependencies

- **React Ecosystem**: React 18, React DOM, React Query for state management
- **Backend**: Express.js with TypeScript support
- **Database**: Drizzle ORM with PostgreSQL dialect, `pg` driver
- **Build Tools**: Vite for frontend, esbuild for backend, TypeScript compiler

## UI and Design System

- **Component Library**: Radix UI primitives for accessible components
- **Styling**: Tailwind CSS with PostCSS processing
- **Icons**: Lucide React icons and Font Awesome integration
- **Form Handling**: React Hook Form with Hookform resolvers

## AI Integration

- **OpenAI API**: `OPENAI_CHAT_MODEL` (default gpt-6-luna) for tutoring and question generation; `OPENAI_UTILITY_MODEL` (default gpt-5-nano) for answer verification
- **Personalized Responses**: AI adapts to the student's grade and name for tailored interactions
- **Multimodal Support**: Image analysis capabilities for visual homework assistance
- **Safety Features**: Custom system prompts and content filtering for child safety
- **Educational Focus**: AI responses strictly limited to academic and homework assistance

## Development Tools

- **Type Validation**: Zod for runtime type checking and schema validation
- **Email Service**: Gmail (nodemailer, `GMAIL_USER` / `GMAIL_PASSWORD`) for automated daily summary emails
- **Object Storage**: File upload capabilities for image-based homework assistance
- **Content Filtering**: Custom safety filters for child-appropriate content
- **Date Handling**: date-fns for date manipulation and formatting
- **Development Environment**: Replit-specific plugins for enhanced development experience

## Database and Infrastructure

- **Primary Database**: PostgreSQL (the `postgres` service in `docker-compose.yml` for self-hosting)
- **ORM**: Drizzle ORM for type-safe database operations
- **Schema Design**: User registration with grade and parent email fields
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Email Scheduling**: Daily automated email summaries at 8 PM
- **Deployment Options**: 
  - Native Replit hosting with automatic scaling
  - Docker containerization for self-hosting (Raspberry Pi optimized)
  - Multi-stage builds with ARM architecture support
  - Health check endpoints for container orchestration

## Updates (December 2026)

- ✅ **Chat Pictures**: Tutor can draw fraction bars, number lines, area models, place-value charts, tape diagrams and coordinate grids
- ✅ **Grade 8**: Virginia SOL standards for grades 3-8 (`SOL/standards-2026.json`)
- ✅ **Grade, Not Age**: The app no longer asks for or stores a student's age; everything goes by grade
- ✅ **Edit Profile and Parent PIN**: Profile editing at `/profile`; optional PIN for registering and editing
- ✅ **Identity Reminders**: "Are you <name>?" when opening an account and after 30 minutes without activity
- ✅ **Python Prototype Removed**: The unused SQLAlchemy files in `server/` were deleted

## Earlier Updates (January 2025)

A historical log, left as written. Some entries describe things that have since changed (age collection, SendGrid, GPT-4o).


- ✅ **Database Migration**: Successfully migrated from in-memory to PostgreSQL storage
- ✅ **User Registration**: Complete registration system with age/grade collection
- ✅ **AI Personalization**: Enhanced AI responses based on user demographics
- ✅ **Email System**: Daily summary emails via SendGrid integration
- ✅ **Docker Deployment**: ARM-optimized containers for Raspberry Pi deployment
- ✅ **Content Safety**: Advanced filtering for child-appropriate interactions
- ✅ **Image Upload**: Multimodal AI support for visual homework assistance
- ✅ **Registration Fix**: Resolved API endpoint routing issue for user registration
- ✅ **User Selection Interface**: Added user profile selection on app startup to avoid re-registration
- ✅ **User-Specific Chats**: Implemented user-specific chat history with proper isolation
- ✅ **Logout Functionality**: Added user switching capability with logout button
- ✅ **Query Cache Management**: Fixed cache invalidation for seamless user selection updates
- ✅ **Speech-to-Text Integration**: Added voice input functionality using Web Speech API for English transcription
- ✅ **Replit Migration**: Successfully migrated from Replit Agent to standard Replit environment
- ✅ **iPad Mobile Optimization**: Enhanced mobile viewport handling and input positioning for iPad users with sticky input area and improved keyboard behavior
- ✅ **SOL Assessment System**: Implemented Virginia Standards of Learning assessment framework with separate interface
- ✅ **AI-Powered Question Generation**: Added OpenAI GPT-4o integration for creating MCQ, Fill-in-the-Blank, and Constructed Response questions aligned to SOL standards
- ✅ **Assessment Database Schema**: Created comprehensive database structure for SOL standards, assessment items, attempts, and mastery tracking
- ✅ **Dual-Mode Application**: Separated conversational chat and SOL assessment into distinct interfaces with dedicated navigation
- ✅ **PostgreSQL Database**: Provisioned and migrated to PostgreSQL with full SOL schema deployment
- ✅ **Standards Data Migration**: Successfully imported Virginia SOL standards for Mathematics, Science, and English subjects
- ✅ **SQLAlchemy ORM Integration**: Implemented SQLAlchemy-inspired ORM pattern for database management with TypeScript models, providing clean interfaces for User, Chat, Message, SolStandard, AssessmentItem, and AssessmentAttempt entities
- ✅ **Multi-Question Assessment Support**: Added ability to set number of questions (1-10) for SOL assessments with progress tracking, question queuing, and summary view showing completion statistics