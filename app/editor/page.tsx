"use client"

import type React from "react"

import { Suspense, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  getSession,
  getCommands,
  getTags,
  addCommand,
  updateCommand,
  deleteCommand,
  addTag,
  updateTag,
  deleteTag,
  updateCommandTags,
  getPlaceholders,
  addPlaceholder,
  updatePlaceholder,
  deletePlaceholder,
  getPlaceholderSets,
  addPlaceholderSet,
  updatePlaceholderSet,
  deletePlaceholderSet,
  getPlaceholderValues,
  addPlaceholderValue,
  updatePlaceholderValue,
  deletePlaceholderValue,
  getNotes,
  addNote,
  updateNote,
  deleteNote,
  updateNoteTags,
  getCommandSteps,
  updateCommandSteps,
  type Command,
  type Tag,
  type Placeholder,
  type PlaceholderSet,
  type PlaceholderValue,
  type Note,
  type CommandStep,
} from "@/lib/storage"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AppShell } from "@/components/app-shell"
import { TagChip, TagToggle } from "@/components/tag-chip"
import { SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { SquareTerminal, FileText, Tag as TagIcon, Braces, Layers } from "lucide-react"
import { Trash2, Edit, Plus, Save, X, ChevronDown, ChevronUp, Settings } from "lucide-react"
import { ConfirmDialog, useConfirmDialog } from "@/components/ui/confirm-dialog"
import { useToast } from "@/hooks/use-toast"
import { CommandPreview } from "@/components/vault/command-block"
import { NoteMarkdown } from "@/components/vault/note-markdown"

function EditorPageImpl() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { confirm, ConfirmDialogComponent } = useConfirmDialog()
  const { toast } = useToast()
  const [commands, setCommands] = useState<Command[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [placeholders, setPlaceholders] = useState<Placeholder[]>([])
  const [placeholderSets, setPlaceholderSets] = useState<PlaceholderSet[]>([])
  const [placeholderValues, setPlaceholderValues] = useState<PlaceholderValue[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [activeTab, setActiveTab] = useState<"commands" | "tags" | "placeholders" | "placeholderSets" | "notes">("commands")
  const [editingCommand, setEditingCommand] = useState<Command | null>(null)
  const [editingTag, setEditingTag] = useState<Tag | null>(null)
  const [editingPlaceholder, setEditingPlaceholder] = useState<Placeholder | null>(null)
  const [editingPlaceholderSet, setEditingPlaceholderSet] = useState<PlaceholderSet | null>(null)
  const [editingNote, setEditingNote] = useState<Note | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    command: "",
    description: "",
    is_multi_step: false,
  })
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [tagForm, setTagForm] = useState({ name: "" })
  const [placeholderName, setPlaceholderName] = useState("")
  const [placeholderSetName, setPlaceholderSetName] = useState("")
  const [selectedPlaceholderSet, setSelectedPlaceholderSet] = useState<string>("")
  const [noteForm, setNoteForm] = useState({ title: "", content: "" })
  const [selectedNoteTagIds, setSelectedNoteTagIds] = useState<string[]>([])
  const [commandSteps, setCommandSteps] = useState<{ step_number: number; command: string; comment: string }[]>([])
  const [expandedEditor, setExpandedEditor] = useState(false)
  const [editorSearch, setEditorSearch] = useState("")

  const noteContentTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const [isUploadingNoteImage, setIsUploadingNoteImage] = useState(false)

  // Placeholder autocomplete state
  const [showPlaceholderAutocomplete, setShowPlaceholderAutocomplete] = useState(false)
  const [autocompleteIndex, setAutocompleteIndex] = useState(0)
  const [commandTextareaRef, setCommandTextareaRef] = useState<HTMLTextAreaElement | null>(null)
  const stepTextareaRefs = useRef<Array<HTMLTextAreaElement | null>>([])
  const placeholderAutocompleteListRef = useRef<HTMLDivElement | null>(null)
  const placeholderAutocompleteSelectedItemRef = useRef<HTMLButtonElement | null>(null)
  const [placeholderAutocompletePosition, setPlaceholderAutocompletePosition] = useState<{ top: number; left: number } | null>(null)
  const [activeStepIndexForAutocomplete, setActiveStepIndexForAutocomplete] = useState<number | null>(null)

  const [placeholderValueForm, setPlaceholderValueForm] = useState<Record<string, string>>({})

  const [pendingCommandId, setPendingCommandId] = useState<string | null>(null)
  const [pendingNoteId, setPendingNoteId] = useState<string | null>(null)
  const [dataLoaded, setDataLoaded] = useState(false)

  useEffect(() => {
    const commandId = searchParams.get("commandId")
    const noteId = searchParams.get("noteId")

    if (commandId) {
      setPendingCommandId(commandId)
    }
    if (noteId) {
      setPendingNoteId(noteId)
    }
  }, [searchParams])

  useEffect(() => {
    if (!getSession()) {
      router.push("/login")
      return
    }

    void loadData()
  }, [router])

  useEffect(() => {
    if (selectedPlaceholderSet) {
      void loadPlaceholderValues(selectedPlaceholderSet)
    }
  }, [selectedPlaceholderSet])

  useEffect(() => {
    if (!showPlaceholderAutocomplete) return
    const listEl = placeholderAutocompleteListRef.current
    const selectedEl = placeholderAutocompleteSelectedItemRef.current
    if (!listEl || !selectedEl) return

    // Ensure the highlighted item stays visible inside the scroll container
    const itemTop = selectedEl.offsetTop
    const itemBottom = itemTop + selectedEl.offsetHeight
    const viewTop = listEl.scrollTop
    const viewBottom = viewTop + listEl.clientHeight

    if (itemTop < viewTop) {
      listEl.scrollTop = itemTop
    } else if (itemBottom > viewBottom) {
      listEl.scrollTop = itemBottom - listEl.clientHeight
    }
  }, [autocompleteIndex, showPlaceholderAutocomplete])

  const loadData = async () => {
    const [cmds, tgs, phs, sets, nts] = await Promise.all([
      getCommands(),
      getTags(),
      getPlaceholders(),
      getPlaceholderSets(),
      getNotes(),
    ])
    setCommands(cmds)
    setTags(tgs)
    setPlaceholders(phs)
    setPlaceholderSets(sets)
    setNotes(nts)
    if (sets.length > 0 && !selectedPlaceholderSet) {
      setSelectedPlaceholderSet(sets[0].id)
    }

    setDataLoaded(true)
  }

  useEffect(() => {
    if (!dataLoaded) return

    const openFromQuery = async () => {
      if (pendingCommandId) {
        const cmd = commands.find((c) => c.id === pendingCommandId)
        if (cmd) {
          setActiveTab("commands")
          await handleEditCommand(cmd)
        } else {
          toast({
            title: "Not found",
            description: "The requested command could not be found.",
            variant: "destructive",
          })
        }
        setPendingCommandId(null)
        router.replace("/editor")
        return
      }

      if (pendingNoteId) {
        const note = notes.find((n) => n.id === pendingNoteId)
        if (note) {
          setActiveTab("notes")
          handleEditNote(note)
        } else {
          toast({
            title: "Not found",
            description: "The requested note could not be found.",
            variant: "destructive",
          })
        }
        setPendingNoteId(null)
        router.replace("/editor")
      }
    }

    void openFromQuery()
  }, [dataLoaded, pendingCommandId, pendingNoteId, commands, notes, router, toast])

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteForm.title.trim() || !noteForm.content.trim()) return

    // Check for duplicate note title (excluding current note if editing)
    const isDuplicate = notes.some(note => 
      note.title.toLowerCase() === noteForm.title.toLowerCase().trim() && 
      (!editingNote || note.id !== editingNote.id)
    )

    if (isDuplicate) {
      toast({
        title: "Duplicate Note Title",
        description: `A note with the title "${noteForm.title.trim()}" already exists. Please choose a different title.`,
        variant: "destructive",
      })
      return
    }

    if (editingNote) {
      await updateNote(editingNote.id, { title: noteForm.title.trim(), content: noteForm.content.trim() })
      await updateNoteTags(editingNote.id, selectedNoteTagIds)
    } else {
      const newNote = await addNote(noteForm.title.trim(), noteForm.content.trim())
      if (selectedNoteTagIds.length > 0) {
        await updateNoteTags(newNote.id, selectedNoteTagIds)
      }
    }
    resetNoteForm()
    await loadData()
  }

  const handleDeleteNote = async (id: string) => {
    confirm({
      title: "Delete Note",
      message: "Are you sure you want to delete this note? This action cannot be undone.",
      onConfirm: async () => {
        try {
          await deleteNote(id)
          if (editingNote?.id === id) {
            setEditingNote(null)
            setIsAdding(false)
            resetNoteForm()
          }
          await loadData()
          toast({
            title: "Note deleted",
            description: "The note has been deleted.",
          })
        } catch (error) {
          console.error("Failed to delete note:", error)
          toast({
            title: "Delete failed",
            description: error instanceof Error ? error.message : "Failed to delete note. Check console for details.",
            variant: "destructive",
          })
        }
      },
      confirmText: "Delete",
      cancelText: "Cancel",
      type: "danger",
    })
  }

  const handleEditNote = (note: Note) => {
    setEditingNote(note)
    setNoteForm({
      title: note.title,
      content: note.content,
    })
    if (note.tags) {
      setSelectedNoteTagIds(note.tags.map((t) => t.id))
    } else {
      setSelectedNoteTagIds([])
    }
    setIsAdding(true)
    
    // Scroll to top of page smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const resetNoteForm = () => {
    setNoteForm({ title: "", content: "" })
    setSelectedNoteTagIds([])
    setEditingNote(null)
    setIsAdding(false)
  }

  const loadPlaceholderValues = async (setId: string) => {
    if (!setId) return
    const values = await getPlaceholderValues(setId)
    setPlaceholderValues(values)
    const formValues: Record<string, string> = {}
    for (const v of values) {
      formValues[v.placeholder_name] = v.default_value
    }
    // Ensure all placeholders have a value (empty string if not set)
    for (const ph of placeholders) {
      if (!(ph.name in formValues)) {
        formValues[ph.name] = ""
      }
    }
    setPlaceholderValueForm(formValues)
  }

  const handleCommandSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const normalizedName = formData.name.trim()

      // Check for duplicate command name (excluding current command if editing)
      const isDuplicate = commands.some(cmd => 
        cmd.name.trim().toLowerCase() === normalizedName.toLowerCase() && 
        (!editingCommand || cmd.id !== editingCommand.id)
      )

      if (isDuplicate) {
        toast({
          title: "Duplicate Command Name",
          description: `A command with the name "${normalizedName}" already exists. Please choose a different name.`,
          variant: "destructive",
        })
        return
      }

      // Prepare command data
      let commandData = { ...formData }

      if (typeof commandData.name === "string") {
        commandData.name = commandData.name.trim()
      }

      if (typeof commandData.description === "string") {
        commandData.description = commandData.description.trim()
      }
      
      // For multi-step commands, convert steps to command string
      if (formData.is_multi_step) {
        const normalizedSteps = commandSteps
          .map((step) => ({
            ...step,
            command: (step.command ?? "").trim(),
            comment: step.comment ?? "",
          }))
          .filter((step) => step.command.length > 0)

        if (normalizedSteps.length === 0) {
          toast({
            title: "Validation Error",
            description: "Multi-step commands must include at least one step with a command.",
            variant: "destructive",
          })
          return
        }

        commandData.command = normalizedSteps.map((step) => step.command).join("\n")
      }

      let commandId: string

      if (editingCommand) {
        commandId = editingCommand.id
        await updateCommand(commandId, commandData)
        await updateCommandTags(commandId, selectedTagIds)
      } else {
        const newCommand = await addCommand(commandData)
        commandId = newCommand.id
        if (selectedTagIds.length > 0) {
          await updateCommandTags(commandId, selectedTagIds)
        }
      }

      // Save command steps if it's a multi-step command
      if (formData.is_multi_step) {
        await updateCommandSteps(commandId, commandSteps)
      }

      resetForm()
      await loadData()
    } catch (error) {
      console.error("Failed to save command:", error)
      toast({
        title: "Save Failed",
        description: error instanceof Error ? error.message : "Failed to save command. Check console for details.",
        variant: "destructive",
      })
    }
  }

  const handleDeleteCommand = async (id: string) => {
    confirm({
      title: "Delete Command",
      message: "Are you sure you want to delete this command? This action cannot be undone.",
      onConfirm: async () => {
        try {
          await deleteCommand(id)
          if (editingCommand?.id === id) {
            setEditingCommand(null)
            setIsAdding(false)
            resetForm()
          }
          await loadData()
          toast({
            title: "Command deleted",
            description: "The command has been deleted.",
          })
        } catch (error) {
          console.error("Failed to delete command:", error)
          toast({
            title: "Delete failed",
            description: error instanceof Error ? error.message : "Failed to delete command. Check console for details.",
            variant: "destructive",
          })
        }
      },
      confirmText: "Delete",
      cancelText: "Cancel",
      type: "danger",
    })
  }

  const handlePlaceholderSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!placeholderName.trim()) {
      toast({
        title: "Validation Error",
        description: "Placeholder name cannot be empty.",
        variant: "destructive",
      })
      return
    }
    
    // Validate placeholder name format
    const namePattern = /^[a-zA-Z0-9_]+$/
    if (!namePattern.test(placeholderName.trim())) {
      toast({
        title: "Invalid Format",
        description: "Placeholder names can only contain letters, numbers, and underscores (no spaces or special characters).",
        variant: "destructive",
      })
      return
    }
    
    // Check for duplicate placeholder name (excluding current placeholder if editing)
    const isDuplicate = placeholders.some(ph => 
      ph.name.toLowerCase() === placeholderName.toLowerCase().trim() && 
      (!editingPlaceholder || ph.id !== editingPlaceholder.id)
    )

    if (isDuplicate) {
      toast({
        title: "Duplicate Placeholder",
        description: `A placeholder with the name "${placeholderName.trim()}" already exists.`,
        variant: "destructive",
      })
      return
    }

    try {
      if (editingPlaceholder) {
        await updatePlaceholder(editingPlaceholder.id, { name: placeholderName.trim() })
      } else {
        await addPlaceholder(placeholderName.trim())
      }
      setPlaceholderName("")
      resetPlaceholderForm()
      await loadData()
    } catch (error) {
      console.error("Failed to save placeholder:", error)
      toast({
        title: "Save Failed",
        description: "Failed to save placeholder. Check console for details.",
        variant: "destructive",
      })
    }
  }

  const handleDeletePlaceholder = async (id: string) => {
    confirm({
      title: "Delete Placeholder",
      message: "Are you sure you want to delete this placeholder? This will affect all commands using this placeholder.",
      onConfirm: async () => {
        await deletePlaceholder(id)
        await loadData()
      },
      confirmText: "Delete",
      cancelText: "Cancel",
      type: "danger",
    })
  }

  const handleEditPlaceholder = (ph: Placeholder) => {
    setEditingPlaceholder(ph)
    setPlaceholderName(ph.name)
    setIsAdding(true)
    
    // Scroll to top of page smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePlaceholderSetSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!placeholderSetName.trim()) return
    if (editingPlaceholderSet) {
      await updatePlaceholderSet(editingPlaceholderSet.id, { name: placeholderSetName.trim() })
    } else {
      await addPlaceholderSet(placeholderSetName.trim())
    }
    setPlaceholderSetName("")
    resetPlaceholderSetForm()
    await loadData()
  }

  const handleDeletePlaceholderSet = async (id: string) => {
    confirm({
      title: "Delete Placeholder Set",
      message: "Are you sure you want to delete this placeholder set? All associated default values will be deleted.",
      onConfirm: async () => {
        await deletePlaceholderSet(id)
        if (selectedPlaceholderSet === id) {
          setSelectedPlaceholderSet("")
        }
        await loadData()
      },
      confirmText: "Delete",
      cancelText: "Cancel",
      type: "danger",
    })
  }

  const handleEditPlaceholderSet = (set: PlaceholderSet) => {
    setEditingPlaceholderSet(set)
    setPlaceholderSetName(set.name)
    setIsAdding(true)
    
    // Scroll to top of page smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const resetPlaceholderSetForm = () => {
    setPlaceholderSetName("")
    setEditingPlaceholderSet(null)
    setIsAdding(false)
  }

  const handlePlaceholderValueChange = (placeholderName: string, value: string) => {
    setPlaceholderValueForm((prev) => ({ ...prev, [placeholderName]: value }))
  }

  const handleSavePlaceholderValues = async () => {
    if (!selectedPlaceholderSet) return
    try {
      for (const [placeholderName, defaultValue] of Object.entries(placeholderValueForm)) {
        await updatePlaceholderValue(selectedPlaceholderSet, placeholderName, defaultValue)
      }
      await loadPlaceholderValues(selectedPlaceholderSet)
      toast({
        title: "Success",
        description: "Placeholder values saved successfully!",
      })
    } catch (error) {
      console.error("Failed to save placeholder values:", error)
      toast({
        title: "Save Failed",
        description: "Failed to save placeholder values. Check console for details.",
        variant: "destructive",
      })
    }
  }

  const handleEditCommand = async (cmd: Command) => {
    setEditingCommand(cmd)
    setFormData({
      name: cmd.name,
      command: cmd.command,
      description: cmd.description,
      is_multi_step: cmd.is_multi_step,
    })
    
    // Set selected tags
    if (cmd.tags) {
      setSelectedTagIds(cmd.tags.map(tag => tag.id))
    } else {
      setSelectedTagIds([])
    }
    
    // Load command steps if it's a multi-step command
    if (cmd.is_multi_step) {
      try {
        const steps = await getCommandSteps(cmd.id)

        // If there are no persisted step rows yet, derive steps from the stored command string
        if (!steps || steps.length === 0) {
          const fallbackSteps = cmd.command
            .split('\n')
            .filter((step) => step.trim())
            .map((step, index) => ({
              step_number: index + 1,
              command: step.trim(),
              comment: '',
            }))
          setCommandSteps(fallbackSteps)
        } else {
          setCommandSteps(
            steps.map((step) => ({
              step_number: step.step_number,
              command: step.command,
              comment: step.comment,
            })),
          )
        }

        setExpandedEditor(true)
      } catch (error) {
        console.error("Failed to load command steps:", error)
        // Fallback to parsing the command string if API fails
        const fallbackSteps = cmd.command
          .split('\n')
          .filter((step) => step.trim())
          .map((step, index) => ({
            step_number: index + 1,
            command: step.trim(),
            comment: '',
          }))
        setCommandSteps(fallbackSteps)
        setExpandedEditor(true)
      }
    } else {
      setCommandSteps([])
      setExpandedEditor(false)
    }
    
    setIsAdding(true)
    
    // Scroll to top of page smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const resetForm = () => {
    setFormData({
      name: "",
      command: "",
      description: "",
      is_multi_step: false,
    })
    setSelectedTagIds([])
    setEditingCommand(null)
    setIsAdding(false)
    setCommandSteps([])
    setExpandedEditor(false)
  }

  const handleTagSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tagForm.name.trim()) return
    
    try {
      if (editingTag) {
        await updateTag(editingTag.id, { name: tagForm.name.trim() })
      } else {
        await addTag({ name: tagForm.name.trim() })
      }
      setTagForm({ name: "" })
      resetTagForm()
      await loadData()
    } catch (error) {
      console.error("Failed to save tag:", error)
      toast({
        title: "Save Failed",
        description: "Failed to save tag. Check console for details.",
        variant: "destructive",
      })
    }
  }

  const handleEditTag = (tag: Tag) => {
    setEditingTag(tag)
    setTagForm({ name: tag.name })
    setIsAdding(true)
    
    // Scroll to top of page smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const resetTagForm = () => {
    setTagForm({ name: "" })
    setEditingTag(null)
    setIsAdding(false)
  }

  const handleDeleteTag = async (id: string) => {
    confirm({
      title: "Delete Tag",
      message: "Are you sure you want to delete this tag? This will remove the tag from all commands using it.",
      onConfirm: async () => {
        await deleteTag(id)
        await loadData()
      },
      confirmText: "Delete",
      cancelText: "Cancel",
      type: "danger",
    })
  }

  // Multi-step editor functions
  const handleMultiStepToggle = (checked: boolean) => {
    setFormData({ ...formData, is_multi_step: checked })
    if (checked) {
      setExpandedEditor(true)
      // Initialize with current command as first step if it exists
      if (formData.command.trim()) {
        const steps = formData.command.split('\n').filter((step, index) => step.trim()).map((step, index) => ({
          step_number: index + 1,
          command: step.trim(),
          comment: ''
        }))
        setCommandSteps(steps.length > 0 ? steps : [{ step_number: 1, command: '', comment: '' }])
      } else {
        setCommandSteps([{ step_number: 1, command: '', comment: '' }])
      }
    } else {
      setExpandedEditor(false)
      // Convert steps back to single command string
      const commandString = commandSteps.map(step => step.command).join('\n')
      setFormData({ ...formData, command: commandString, is_multi_step: false })
      setCommandSteps([])
    }
  }

  const addStep = () => {
    const newStepNumber = commandSteps.length + 1
    setCommandSteps([...commandSteps, { step_number: newStepNumber, command: '', comment: '' }])
  }

  const updateStep = (index: number, field: 'command' | 'comment', value: string) => {
    const updatedSteps = [...commandSteps]
    updatedSteps[index] = { ...updatedSteps[index], [field]: value }
    setCommandSteps(updatedSteps)
  }

  const removeStep = (index: number) => {
    const updatedSteps = commandSteps.filter((_, i) => i !== index)
    // Renumber steps
    const renumberedSteps = updatedSteps.map((step, i) => ({ ...step, step_number: i + 1 }))
    setCommandSteps(renumberedSteps)
  }

  const resetPlaceholderForm = () => {
    setPlaceholderName("")
    setEditingPlaceholder(null)
    setIsAdding(false)
  }

  const getCaretViewportPosition = (textarea: HTMLTextAreaElement, caretPos: number) => {
    const computed = window.getComputedStyle(textarea)
    const div = document.createElement("div")

    div.style.position = "absolute"
    div.style.visibility = "hidden"
    div.style.whiteSpace = "pre-wrap"
    div.style.wordWrap = "break-word"

    div.style.fontFamily = computed.fontFamily
    div.style.fontSize = computed.fontSize
    div.style.fontWeight = computed.fontWeight
    div.style.letterSpacing = computed.letterSpacing
    div.style.lineHeight = computed.lineHeight
    div.style.textTransform = computed.textTransform
    div.style.padding = computed.padding
    div.style.border = computed.border
    div.style.boxSizing = computed.boxSizing
    div.style.width = `${textarea.clientWidth}px`

    const value = textarea.value
    div.textContent = value.slice(0, caretPos)

    const span = document.createElement("span")
    span.textContent = value.slice(caretPos) || "."
    div.appendChild(span)

    document.body.appendChild(div)

    const spanRect = span.getBoundingClientRect()
    const divRect = div.getBoundingClientRect()
    document.body.removeChild(div)

    const taRect = textarea.getBoundingClientRect()
    const left = taRect.left + (spanRect.left - divRect.left) - textarea.scrollLeft
    const top = taRect.top + (spanRect.top - divRect.top) - textarea.scrollTop

    const lineHeight = Number.parseFloat(computed.lineHeight) || 16
    return { left, top: top + lineHeight }
  }

  const handleCommandInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    setFormData({ ...formData, command: value })

    const cursorPos = e.target.selectionStart
    const beforeCursor = value.slice(0, cursorPos)
    const openBracesMatch = beforeCursor.match(/\{\{$/)

    if (openBracesMatch) {
      setShowPlaceholderAutocomplete(true)
      setAutocompleteIndex(0)
      setActiveStepIndexForAutocomplete(null)
      setPlaceholderAutocompletePosition(getCaretViewportPosition(e.target, cursorPos))
    } else {
      setShowPlaceholderAutocomplete(false)
      setPlaceholderAutocompletePosition(null)
    }
  }

  const handleStepCommandInput = (index: number, e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    // Update the step content
    updateStep(index, "command", value)

    // Detect `{{` immediately before the cursor position
    const cursorPos = e.target.selectionStart
    const beforeCursor = value.slice(0, cursorPos)
    const openBracesMatch = beforeCursor.match(/\{\{$/)

    if (openBracesMatch) {
      setShowPlaceholderAutocomplete(true)
      setAutocompleteIndex(0)
      setActiveStepIndexForAutocomplete(index)
      setPlaceholderAutocompletePosition(getCaretViewportPosition(e.target, cursorPos))
    } else {
      setShowPlaceholderAutocomplete(false)
      setActiveStepIndexForAutocomplete(null)
      setPlaceholderAutocompletePosition(null)
    }
  }

  const insertPlaceholder = (placeholder: string, stepIndex?: number) => {
    // If a specific step index is provided, always target that step
    if (typeof stepIndex === "number") {
      if (stepIndex < 0 || stepIndex >= commandSteps.length) {
        setShowPlaceholderAutocomplete(false)
        setActiveStepIndexForAutocomplete(null)
        return
      }

      const updatedSteps = [...commandSteps]
      const current = updatedSteps[stepIndex]
      const textarea = stepTextareaRefs.current[stepIndex]
      const value = textarea?.value ?? current.command ?? ""
      const cursorPos = textarea?.selectionStart ?? value.length
      const beforeCursor = value.slice(0, cursorPos)
      const afterCursor = value.slice(cursorPos)
      const newValue = beforeCursor.replace(/\{\{$/, `{{${placeholder}}}`) + afterCursor

      updatedSteps[stepIndex] = { ...current, command: newValue }
      setCommandSteps(updatedSteps)
      setShowPlaceholderAutocomplete(false)
      setActiveStepIndexForAutocomplete(null)
      setPlaceholderAutocompletePosition(null)

      if (textarea) {
        setTimeout(() => {
          textarea.focus()
          const newCursorPos = beforeCursor.replace(/\{\{$/, `{{${placeholder}}}`).length
          textarea.setSelectionRange(newCursorPos, newCursorPos)
        }, 0)
      }
      return
    }

    // If we're in single-command mode, operate on the main textarea
    if (activeStepIndexForAutocomplete === null) {
      if (!commandTextareaRef) return
      const value = commandTextareaRef.value
      const cursorPos = commandTextareaRef.selectionStart
      const beforeCursor = value.slice(0, cursorPos)
      const afterCursor = value.slice(cursorPos)
      const newValue = beforeCursor.replace(/\{\{$/, `{{${placeholder}}}`) + afterCursor
      setFormData({ ...formData, command: newValue })
      setShowPlaceholderAutocomplete(false)
      setPlaceholderAutocompletePosition(null)
      // Focus back and set cursor after inserted placeholder
      setTimeout(() => {
        commandTextareaRef.focus()
        const newCursorPos = beforeCursor.replace(/\{\{$/, `{{${placeholder}}}`).length
        commandTextareaRef.setSelectionRange(newCursorPos, newCursorPos)
      }, 0)
      return
    }

    // Otherwise we're inside a specific multi-step command textarea determined by state
    const derivedIndex = activeStepIndexForAutocomplete
    if (derivedIndex === null || derivedIndex < 0 || derivedIndex >= commandSteps.length) {
      setShowPlaceholderAutocomplete(false)
      setActiveStepIndexForAutocomplete(null)
      return
    }

    const updatedSteps = [...commandSteps]
    const current = updatedSteps[derivedIndex]
    const textarea = stepTextareaRefs.current[derivedIndex]
    const value = textarea?.value ?? current.command ?? ""
    const cursorPos = textarea?.selectionStart ?? value.length
    const beforeCursor = value.slice(0, cursorPos)
    const afterCursor = value.slice(cursorPos)
    const newValue = beforeCursor.replace(/\{\{$/, `{{${placeholder}}}`) + afterCursor

    updatedSteps[derivedIndex] = { ...current, command: newValue }
    setCommandSteps(updatedSteps)
    setShowPlaceholderAutocomplete(false)
    setActiveStepIndexForAutocomplete(null)
    setPlaceholderAutocompletePosition(null)

    if (textarea) {
      setTimeout(() => {
        textarea.focus()
        const newCursorPos = beforeCursor.replace(/\{\{$/, `{{${placeholder}}}`).length
        textarea.setSelectionRange(newCursorPos, newCursorPos)
      }, 0)
    }
  }

  const handleAutocompleteKeyDown = (e: React.KeyboardEvent, stepIndex?: number) => {
    if (!showPlaceholderAutocomplete) return
    if (placeholders.length === 0) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setAutocompleteIndex((prev) => (prev + 1) % placeholders.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setAutocompleteIndex((prev) => (prev - 1 + placeholders.length) % placeholders.length)
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (placeholders[autocompleteIndex]) {
        insertPlaceholder(placeholders[autocompleteIndex].name, stepIndex)
      }
    } else if (e.key === "Escape") {
      e.preventDefault()
      setShowPlaceholderAutocomplete(false)
      setActiveStepIndexForAutocomplete(null)
      setPlaceholderAutocompletePosition(null)
    }
  }

  const configTabValue: "tags" | "placeholders" | "placeholderSets" | undefined =
    activeTab === "placeholders" || activeTab === "placeholderSets" || activeTab === "tags"
      ? activeTab
      : undefined

  return (
    <>
      <AppShell
        title={
          { commands: "Commands", notes: "Notes", tags: "Tags", placeholders: "Placeholders", placeholderSets: "Placeholder sets" }[
            activeTab as "commands"
          ] ?? "Editor"
        }
        sidebar={
          <SidebarGroup>
            <SidebarGroupLabel>Edit</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {(
                  [
                    ["commands", "Commands", SquareTerminal],
                    ["notes", "Notes", FileText],
                    ["tags", "Tags", TagIcon],
                    ["placeholders", "Placeholders", Braces],
                    ["placeholderSets", "Placeholder sets", Layers],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <SidebarMenuItem key={value}>
                    <SidebarMenuButton
                      isActive={activeTab === value}
                      onClick={() => {
                        setActiveTab(value)
                        resetForm()
                        resetTagForm()
                      }}
                    >
                      <Icon />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        }
      >
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
        {/* Commands Tab */}
        {activeTab === "commands" && (
          <div className="space-y-8">
            {!isAdding && !editingCommand ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Button onClick={() => setIsAdding(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add command
                </Button>
                <Input
                  value={editorSearch}
                  onChange={(e) => setEditorSearch(e.target.value)}
                  placeholder="Filter commands…"
                  className="h-9 max-w-sm bg-card"
                  aria-label="Filter commands"
                />
              </div>
            ) : (
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-border bg-card/80 px-5 py-3">
                  <h2 className="text-sm font-semibold text-foreground">
                    {editingCommand ? "Edit command" : "New command"}
                  </h2>
                  <Button variant="ghost" size="sm" onClick={resetForm} className="h-8 gap-1.5 px-2 text-muted-foreground">
                    <X className="h-4 w-4" />
                    Close
                  </Button>
                </div>

                <form onSubmit={handleCommandSubmit} className="divide-y divide-border">
                  <div className="grid gap-8 p-5 md:grid-cols-2 md:items-start">
                  <div className="space-y-5 min-w-0">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-muted-foreground">
                      Name
                    </Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-muted-foreground">
                      Tags
                    </Label>
                    <div className="rounded-lg border border-border bg-well p-3">
                      {tags.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No tags available. Create tags first.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {tags.map((tag) => {
                            const active = selectedTagIds.includes(tag.id)
                            return (
                              <TagToggle
                                key={tag.id}
                                name={tag.name}
                                active={active}
                                onClick={() => {
                                  if (active) {
                                    setSelectedTagIds(selectedTagIds.filter((id) => id !== tag.id))
                                  } else {
                                    setSelectedTagIds([...selectedTagIds, tag.id])
                                  }
                                }}
                              />
                            )
                          })}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Select multiple tags to categorize this command
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="command" className="text-muted-foreground">
                      Command
                    </Label>
                    
                    {!formData.is_multi_step ? (
                      // Single command mode
                      <div className="relative">
                        <Textarea
                          id="command"
                          ref={setCommandTextareaRef}
                          value={formData.command}
                          onChange={handleCommandInput}
                          onKeyDown={handleAutocompleteKeyDown}
                          className="field-mono min-h-[8rem]"
                          placeholder="nmap -sV -O {{target}}"
                          rows={3}
                          required
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          Use {"{{placeholder}}"} for dynamic values.
                        </p>

                        {showPlaceholderAutocomplete && placeholders.length > 0 && activeStepIndexForAutocomplete === null && (
                          <div
                            className="z-50 w-56 rounded-md border border-border bg-popover shadow-lg"
                            style={
                              placeholderAutocompletePosition
                                ? {
                                    position: "fixed",
                                    left: placeholderAutocompletePosition.left,
                                    top: placeholderAutocompletePosition.top,
                                  }
                                : { position: "absolute", left: 0, top: "100%", marginTop: "0.5rem" }
                            }
                          >
                            <div ref={placeholderAutocompleteListRef} className="max-h-40 overflow-y-auto overscroll-contain">
                              {placeholders.map((ph, idx) => (
                                <button
                                  key={ph.id}
                                  ref={idx === autocompleteIndex ? placeholderAutocompleteSelectedItemRef : null}
                                  type="button"
                                  onMouseDown={(e) => {
                                    // Prevent textarea losing focus before we insert
                                    e.preventDefault()
                                  }}
                                  onClick={() => insertPlaceholder(ph.name)}
                                  onMouseEnter={() => setAutocompleteIndex(idx)}
                                  className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                                    idx === autocompleteIndex
                                      ? "bg-primary/90 text-primary-foreground"
                                      : "bg-transparent text-foreground hover:bg-primary/20"
                                  }`}
                                >
                                  {ph.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      // Multi-step command mode
                      <div className={`border border-border rounded-lg overflow-hidden transition-all duration-300 ${expandedEditor ? 'bg-background/50' : ''}`}>
                        <div 
                          className="flex items-center justify-between p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => setExpandedEditor(!expandedEditor)}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">
                              {commandSteps.length} step{commandSteps.length !== 1 ? 's' : ''}
                            </span>
                            {commandSteps.some(step => step.comment.trim()) && (
                              <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">
                                Has comments
                              </span>
                            )}
                          </div>
                          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${expandedEditor ? 'rotate-180' : ''}`} />
                        </div>
                        
                        <div className={`transition-all duration-300 ${expandedEditor ? 'max-h-[70vh] opacity-100' : 'max-h-0 opacity-0'} overflow-y-auto overflow-x-hidden`}>
                          <div className="p-3 pt-0 space-y-3">
                            {commandSteps.map((step, index) => (
                              <div key={index} className="border border-border rounded-lg p-3 bg-card">
                                <div className="flex items-start justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium text-primary bg-primary/10 px-2 py-1 rounded">
                                      Step {step.step_number}
                                    </span>
                                  </div>
                                  {commandSteps.length > 1 && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => removeStep(index)}
                                      className="h-6 w-6 p-0"
                                    >
                                      <X className="w-3 h-3" />
                                    </Button>
                                  )}
                                </div>
                                
                                <div className="space-y-2 relative">
                                  <Textarea
                                    ref={(el) => {
                                      stepTextareaRefs.current[index] = el
                                    }}
                                    value={step.command}
                                    onChange={(e) => handleStepCommandInput(index, e)}
                                    onKeyDown={(e) => handleAutocompleteKeyDown(e, index)}
                                    className="field-mono min-h-[4.5rem] text-sm"
                                    placeholder="Enter command for this step..."
                                    rows={2}
                                  />

                                  {showPlaceholderAutocomplete && placeholders.length > 0 && activeStepIndexForAutocomplete === index && (
                                    <div
                                      className="z-50 w-56 rounded-md border border-border bg-popover shadow-lg"
                                      style={
                                        placeholderAutocompletePosition
                                          ? {
                                              position: "fixed",
                                              left: placeholderAutocompletePosition.left,
                                              top: placeholderAutocompletePosition.top,
                                            }
                                          : { position: "absolute", left: 0, top: "100%", marginTop: "0.5rem" }
                                      }
                                    >
                                      <div ref={placeholderAutocompleteListRef} className="max-h-40 overflow-y-auto overscroll-contain">
                                        {placeholders.map((ph, idx) => (
                                          <button
                                            key={ph.id}
                                            ref={idx === autocompleteIndex ? placeholderAutocompleteSelectedItemRef : null}
                                            type="button"
                                            onMouseDown={(e) => {
                                              // Prevent textarea losing focus before we insert
                                              e.preventDefault()
                                            }}
                                            onClick={() => insertPlaceholder(ph.name)}
                                            onMouseEnter={() => setAutocompleteIndex(idx)}
                                            className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                                              idx === autocompleteIndex
                                                ? "bg-primary/90 text-primary-foreground"
                                                : "bg-transparent text-foreground hover:bg-primary/20"
                                            }`}
                                          >
                                            {ph.name}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  
                                  <Input
                                    value={step.comment}
                                    onChange={(e) => updateStep(index, 'comment', e.target.value)}
                                    className="text-sm"
                                    placeholder="Add comment for this step (optional)..."
                                  />
                                </div>
                              </div>
                            ))}
                            
                            <Button
                              type="button"
                              variant="outline"
                              onClick={addStep}
                              className="w-full text-sm"
                            >
                              <Plus className="w-4 h-4 mr-2" />
                              Add Step
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    <div className="flex items-center space-x-2 pt-2">
                      <input
                        type="checkbox"
                        id="is_multi_step"
                        checked={formData.is_multi_step}
                        onChange={(e) => handleMultiStepToggle(e.target.checked)}
                        
                      />
                      <Label htmlFor="is_multi_step" className="text-muted-foreground flex items-center gap-2">
                        Multi-step command with comments
                      </Label>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description" className="text-muted-foreground">
                      Description
                    </Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="min-h-[5.5rem] resize-y text-[15px] leading-relaxed"
                      rows={3}
                      required
                    />
                  </div>
                  </div>

                  <aside className="hidden min-w-0 space-y-4 md:block">
                    <div>
                      <p className="eyebrow mb-2">Vault preview</p>
                      <CommandPreview
                        command={
                          formData.is_multi_step
                            ? commandSteps.map((s) => s.command).filter(Boolean).join("\n") || "# Add steps…"
                            : formData.command || "# Type a command…"
                        }
                      />
                    </div>
                    {formData.description.trim() && (
                      <div className="editor-prose">
                        <p className="eyebrow mb-2">Description</p>
                        <p className="whitespace-pre-wrap text-sm text-foreground/85">{formData.description}</p>
                      </div>
                    )}
                  </aside>
                  </div>

                  <div className="editor-form-footer">
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit">
                        <Save className="mr-2 h-4 w-4" />
                        {editingCommand ? "Update command" : "Create command"}
                      </Button>
                      <Button type="button" variant="outline" onClick={resetForm} className="bg-transparent">
                        Cancel
                      </Button>
                    </div>
                    {editingCommand && (
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => handleDeleteCommand(editingCommand.id)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </Button>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* Commands List */}
            {!isAdding && !editingCommand && (
            <div className="space-y-3">
              {commands
                .filter((cmd) => {
                  const q = editorSearch.trim().toLowerCase()
                  if (!q) return true
                  return (
                    cmd.name.toLowerCase().includes(q) ||
                    cmd.description.toLowerCase().includes(q) ||
                    cmd.command.toLowerCase().includes(q)
                  )
                })
                .map((cmd) => (
                <div key={cmd.id} className="row-card overflow-hidden">
                  <div className="flex items-start gap-4 p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{cmd.name}</h3>
                        {cmd.is_multi_step && (
                          <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">multi-step</span>
                        )}
                        {cmd.tags && cmd.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {cmd.tags.map((tag) => (
                              <TagChip key={tag.id} name={tag.name} />
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{cmd.description}</p>
                      <div className="mt-3">
                        <CommandPreview command={cmd.command} maxLines={2} />
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => handleEditCommand(cmd)} aria-label={`Edit ${cmd.name}`}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-9 w-9 text-destructive hover:text-destructive" onClick={() => handleDeleteCommand(cmd.id)} aria-label={`Delete ${cmd.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
                ))}
            </div>
            )}
          </div>
        )}

        {/* Tags Tab */}
        {activeTab === "tags" && (
          <div className="space-y-6">
            {!isAdding ? (
              <Button onClick={() => setIsAdding(true)} >
                <Plus className="w-4 h-4 mr-2" />
                Add Tag
              </Button>
            ) : (
              <div className="panel p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    {editingTag ? "Edit Tag" : "New Tag"}
                  </h2>
                  <Button variant="ghost" size="sm" onClick={resetTagForm}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                <form onSubmit={handleTagSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="tagName" className="text-muted-foreground">
                      Tag Name
                    </Label>
                    <Input
                      id="tagName"
                      value={tagForm.name}
                      onChange={(e) => setTagForm({ ...tagForm, name: e.target.value })}
                      
                      required
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" >
                      <Save className="w-4 h-4 mr-2" />
                      {editingTag ? "Update" : "Create"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetTagForm}
                      className="bg-transparent"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {/* Tags List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tags.map((tag) => (
                <div
                  key={tag.id}
                  className="row-card p-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{tag.name}</h3>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleEditTag(tag)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDeleteTag(tag.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    {commands.filter((c) => c.tags && c.tags.some(t => t.id === tag.id)).length} commands
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Placeholders Tab */}
        {activeTab === "placeholders" && (
          <div className="space-y-6">
            {!isAdding ? (
              <Button onClick={() => setIsAdding(true)} >
                <Plus className="w-4 h-4 mr-2" />
                Add Placeholder
              </Button>
            ) : (
              <div className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    {editingPlaceholder ? "Edit Placeholder" : "New Placeholder"}
                  </h2>
                  <Button variant="ghost" size="sm" onClick={resetPlaceholderForm}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                <form onSubmit={handlePlaceholderSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="placeholderName" className="text-muted-foreground">
                      Placeholder Name
                    </Label>
                    <Input
                      id="placeholderName"
                      value={placeholderName}
                      onChange={(e) => setPlaceholderName(e.target.value)}
                      
                      placeholder="target"
                      pattern="[a-zA-Z0-9_]+"
                      title="Only letters, numbers, and underscores (no spaces or special characters)"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Only letters, numbers, and underscores. Use in commands as {"{{placeholderName}}"}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" >
                      <Save className="w-4 h-4 mr-2" />
                      {editingPlaceholder ? "Update" : "Create"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetPlaceholderForm}
                      className="bg-transparent"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {/* Existing Placeholders List */}
            <div className="space-y-4">
              {placeholders.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border py-10 text-center">
                  <p className="text-muted-foreground">No placeholders defined</p>
                </div>
              ) : (
                placeholders.map((ph) => (
                  <div
                    key={ph.id}
                    className="row-card p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[15px] font-semibold tracking-tight text-foreground mb-1">{ph.name}</h3>
                        <p className="text-xs text-muted-foreground">Use as {"{{" + ph.name + "}}"}</p>
                      </div>
                      <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleEditPlaceholder(ph)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDeletePlaceholder(ph.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Placeholder Sets Tab */}
        {activeTab === "placeholderSets" && (
          <div className="space-y-6">
            {/* Add/Edit Set Form */}
            {!isAdding ? (
              <Button onClick={() => setIsAdding(true)} >
                <Plus className="w-4 h-4 mr-2" />
                Add Placeholder Set
              </Button>
            ) : (
              <div className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    {editingPlaceholderSet ? "Edit Placeholder Set" : "New Placeholder Set"}
                  </h2>
                  <Button variant="ghost" size="sm" onClick={resetPlaceholderSetForm}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                <form onSubmit={handlePlaceholderSetSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="placeholderSetName" className="text-muted-foreground">
                      Set Name
                    </Label>
                    <Input
                      id="placeholderSetName"
                      value={placeholderSetName}
                      onChange={(e) => setPlaceholderSetName(e.target.value)}
                      
                      placeholder="production"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Only letters, numbers, and underscores. This will be shown in the Vault page.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" >
                      <Save className="w-4 h-4 mr-2" />
                      {editingPlaceholderSet ? "Update" : "Create"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetPlaceholderSetForm}
                      className="bg-transparent"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {/* Sets List and Values */}
            {placeholderSets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-10 text-center">
                <p className="text-muted-foreground">No placeholder sets defined</p>
              </div>
            ) : (
              <div className="space-y-6">

                {/* Set List (click card to select set) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {placeholderSets.map((set) => {
                    const isActive = selectedPlaceholderSet === set.id
                    return (
                      <div
                        key={set.id}
                        className={`rounded-lg border bg-card p-4 cursor-pointer transition-colors duration-150 ${
                          isActive
                            ? "border-brass/70 bg-brass-dim"
                            : "border-border hover:border-[oklch(0.37_0.018_255)]"
                        }`}
                        onClick={() => setSelectedPlaceholderSet(set.id)}
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{set.name}</h3>
                          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                            <Button size="sm" variant="outline" onClick={() => handleEditPlaceholderSet(set)}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleDeletePlaceholderSet(set.id)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Default Values for Selected Set */}
                {selectedPlaceholderSet && (
                  <div className="panel p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold text-foreground">
                        Default Values for {placeholderSets.find((s) => s.id === selectedPlaceholderSet)?.name}
                      </h3>
                      <Button onClick={handleSavePlaceholderValues} >
                        <Save className="w-4 h-4 mr-2" />
                        Save Values
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {placeholders.length === 0 ? (
                        <p className="text-muted-foreground">No placeholders defined. Add placeholders first.</p>
                      ) : (
                        placeholders.map((ph) => (
                          <div key={ph.id} className="space-y-2">
                            <Label htmlFor={`value-${ph.id}`} className="text-muted-foreground">
                              {ph.name}
                            </Label>
                            <Input
                              id={`value-${ph.id}`}
                              value={placeholderValueForm[ph.name] || ""}
                              onChange={(e) => handlePlaceholderValueChange(ph.name, e.target.value)}
                              
                              placeholder={`Default value for ${ph.name}`}
                            />
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Notes Tab */}
        {activeTab === "notes" && (
          <div className="space-y-6">
            {/* Add/Edit Note Form */}
            {!isAdding ? (
              <Button onClick={() => setIsAdding(true)} >
                <Plus className="w-4 h-4 mr-2" />
                Add Note
              </Button>
            ) : (
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-border bg-card/80 px-5 py-3">
                  <h2 className="text-sm font-semibold text-foreground">{editingNote ? "Edit note" : "New note"}</h2>
                  <Button variant="ghost" size="sm" onClick={resetNoteForm} className="h-8 gap-1.5 px-2 text-muted-foreground">
                    <X className="h-4 w-4" />
                    Close
                  </Button>
                </div>

                <form onSubmit={handleNoteSubmit} className="divide-y divide-border">
                  <div className="grid gap-6 p-5 md:grid-cols-2 md:items-start">
                  <div className="min-w-0 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="noteTitle" className="text-muted-foreground">
                      Title
                    </Label>
                    <Input
                      id="noteTitle"
                      value={noteForm.title}
                      onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                      
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-muted-foreground">
                      Tags
                    </Label>
                    <div className="rounded-lg border border-border bg-well p-3">
                      {tags.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No tags available. Create tags first.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {tags.map((tag) => {
                            const active = selectedNoteTagIds.includes(tag.id)
                            return (
                              <TagToggle
                                key={tag.id}
                                name={tag.name}
                                active={active}
                                onClick={() => {
                                  if (active) {
                                    setSelectedNoteTagIds(selectedNoteTagIds.filter((id) => id !== tag.id))
                                  } else {
                                    setSelectedNoteTagIds([...selectedNoteTagIds, tag.id])
                                  }
                                }}
                              />
                            )
                          })}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Select tags to categorize this note
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="noteContent" className="text-muted-foreground">
                      Content (Markdown)
                    </Label>
                    <div className="markdown-editor">
                      <div className="markdown-editor-bar">
                        <span className="eyebrow">Markdown</span>
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                          {isUploadingNoteImage ? "Uploading…" : `${noteForm.content.length} chars`}
                        </span>
                      </div>
                      <Textarea
                        id="noteContent"
                        ref={noteContentTextareaRef}
                        value={noteForm.content}
                        onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                        onPaste={async (e) => {
                          const items = e.clipboardData?.items
                          if (!items || items.length === 0) return

                          const imageItem = Array.from(items).find((it) => it.type?.startsWith("image/"))
                          if (!imageItem) return

                          const file = imageItem.getAsFile()
                          if (!file) return

                          e.preventDefault()
                          setIsUploadingNoteImage(true)

                          try {
                            const form = new FormData()
                            form.append("file", file)

                            const res = await fetch("/api/uploads", {
                              method: "POST",
                              body: form,
                            })

                            if (!res.ok) {
                              throw new Error(`Upload failed (${res.status})`)
                            }

                            const data = (await res.json()) as { url?: string }
                            if (!data?.url) {
                              throw new Error("Upload failed")
                            }

                            const md = `\n\n![pasted image|w=600](${data.url})\n\n`
                            const textarea = noteContentTextareaRef.current
                            if (!textarea) {
                              setNoteForm((prev) => ({ ...prev, content: `${prev.content}${md}` }))
                              return
                            }

                            const start = textarea.selectionStart ?? noteForm.content.length
                            const end = textarea.selectionEnd ?? start
                            const before = noteForm.content.slice(0, start)
                            const after = noteForm.content.slice(end)
                            const next = `${before}${md}${after}`
                            setNoteForm((prev) => ({ ...prev, content: next }))

                            // restore caret after inserted markdown
                            setTimeout(() => {
                              textarea.focus()
                              const pos = start + md.length
                              textarea.setSelectionRange(pos, pos)
                            }, 0)

                            toast({
                              title: "Image pasted",
                              description: "Image uploaded and inserted into the note.",
                            })
                          } catch (err) {
                            console.error(err)
                            toast({
                              title: "Paste image failed",
                              description: "Could not upload image from clipboard.",
                              variant: "destructive",
                            })
                          } finally {
                            setIsUploadingNoteImage(false)
                          }
                        }}
                        className="field-prose min-h-[22rem] border-0 bg-transparent shadow-none focus-visible:ring-0"
                        placeholder="# Note title

## Overview
Describe the attack methodology here...

## Commands
```bash
nmap -sV {{target}}
```

## Notes
- **Important**: Remember to...
- Use **bold** for emphasis
- Use `code` for commands"
                        rows={15}
                        style={{ minHeight: "400px" }}
                        required
                      />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Paste images from clipboard · # headers · **bold** · `code` · fenced blocks
                    </p>
                  </div>
                  </div>

                  <aside className="hidden min-w-0 md:block">
                    <p className="eyebrow mb-3">Preview</p>
                    <div className="editor-prose max-h-[70vh] overflow-y-auto">
                      {noteForm.content.trim() ? (
                        <NoteMarkdown
                          content={noteForm.content}
                          onCopy={() => {}}
                          onOpenImage={() => {}}
                        />
                      ) : (
                        <p className="text-sm text-muted-foreground">Markdown preview appears as you type.</p>
                      )}
                    </div>
                  </aside>
                  </div>

                  <div className="editor-form-footer">
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit">
                        <Save className="mr-2 h-4 w-4" />
                        {editingNote ? "Update note" : "Create note"}
                      </Button>
                      <Button type="button" variant="outline" onClick={resetNoteForm} className="bg-transparent">
                        Cancel
                      </Button>
                    </div>
                    {editingNote && (
                      <Button type="button" variant="destructive" onClick={() => handleDeleteNote(editingNote.id)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </Button>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* Notes List */}
            {!isAdding && notes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-10 text-center">
                <p className="text-muted-foreground">No notes defined</p>
              </div>
            ) : !isAdding ? (
              <div className="space-y-3">
                {notes.map((note) => (
                  <div key={note.id} className="row-card overflow-hidden p-4 sm:p-5">
                    <div className="flex items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{note.title}</h3>
                        {note.tags && note.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {note.tags.map((tag) => (
                              <TagChip key={tag.id} name={tag.name} />
                            ))}
                          </div>
                        )}
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                          {note.content.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/[#*`>_-]/g, "").replace(/\s+/g, " ").trim() || "—"}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => handleEditNote(note)} aria-label={`Edit ${note.title}`}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-9 w-9 text-destructive hover:text-destructive" onClick={() => handleDeleteNote(note.id)} aria-label={`Delete ${note.title}`}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </main>
      </AppShell>
      <ConfirmDialogComponent />
    </>
  )
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <EditorPageImpl />
    </Suspense>
  )
}
