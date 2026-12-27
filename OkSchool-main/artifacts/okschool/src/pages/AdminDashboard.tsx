import { useState, useEffect, useMemo } from "react";
import { useLocation, Link } from "wouter";
import {
  LayoutDashboard, FileText, ShoppingCart, BarChart2,
  Search, Eye, Download, Plus, Trash2, LogOut, ClipboardList,
  Edit2, Save, X, AlertCircle, Crown, Lock, Folder as FolderIcon, BookOpen
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { API_BASE } from "@/lib/api";
import {
  useGetAdminStats, useListDocuments, useListAmazonProducts, useListMockTests,
  useDeleteDocument, useDeleteAmazonProduct, useDeleteMockTest,
  useCreateDocument, useCreateAmazonProduct, useCreateMockTest,
  useUpdateDocument, useUpdateAmazonProduct, useUpdateMockTest,
  getGetAdminStatsQueryKey, getListDocumentsQueryKey, getListAmazonProductsQueryKey, getListMockTestsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

type AdminTab = "overview" | "documents" | "materials" | "mock-tests" | "folders" | "references" | "searches";

const NAV = [
  { id: "overview" as AdminTab, label: "Overview", icon: LayoutDashboard },
  { id: "documents" as AdminTab, label: "Documents", icon: FileText },
  { id: "materials" as AdminTab, label: "Materials", icon: ShoppingCart },
  { id: "mock-tests" as AdminTab, label: "Mock Tests", icon: ClipboardList },
  { id: "folders" as AdminTab, label: "Folders", icon: FolderIcon },
  { id: "references" as AdminTab, label: "Articles", icon: BookOpen },
  { id: "searches" as AdminTab, label: "Searches", icon: Search },
];

const CATEGORY_LABELS: Record<string, string> = {
  "notes": "Notes",
  "investigatory-projects": "Investigatory Projects",
  "question-papers": "Question Papers",
  "free-book-pdfs": "Free Book PDFs",
  "practical-files-class-12": "Practical Files Class 12",
  "materials": "Materials",
};

export function AdminDashboard() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const { toast } = useToast();
  const qc = useQueryClient();
  const ADMIN_EMAIL = "kartik1911k@gmail.com";

  // Guard: check admin using Supabase
  useEffect(() => {
    const checkAdmin = async () => {
      const { data } = await supabase.auth.getSession();
      const session = data?.session;
      if (!session || session.user.email !== ADMIN_EMAIL) {
        setLocation("/login");
      }
    };

    checkAdmin();

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" && (!session || session.user.email !== ADMIN_EMAIL)) {
        setLocation("/login");
      }
    });

    return () => data?.subscription?.unsubscribe?.();
  }, [setLocation]);

  const { data: stats } = useGetAdminStats({ query: { queryKey: getGetAdminStatsQueryKey() } });
  const { data: docs } = useListDocuments({}, { query: { queryKey: getListDocumentsQueryKey({}) } });
  const { data: products } = useListAmazonProducts({ query: { queryKey: getListAmazonProductsQueryKey() } });
  const { data: mockTests } = useListMockTests({ query: { queryKey: getListMockTestsQueryKey() } });

  const deleteDoc = useDeleteDocument();
  const deleteProduct = useDeleteAmazonProduct();
  const deleteMockTest = useDeleteMockTest();
  const createDoc = useCreateDocument();
  const createProduct = useCreateAmazonProduct();
  const createMockTest = useCreateMockTest();
  const updateDoc = useUpdateDocument();
  const updateProduct = useUpdateAmazonProduct();
  const updateMockTest = useUpdateMockTest();

  // Edit form state
  const [editDocId, setEditDocId] = useState<number | null>(null);
  const [editDocForm, setEditDocForm] = useState<any>(null);
  const [editDocFile, setEditDocFile] = useState<File | null>(null);
  const [editDocWordFile, setEditDocWordFile] = useState<File | null>(null);
  const [editDocThumbnail, setEditDocThumbnail] = useState<File | null>(null);

  const [editProductId, setEditProductId] = useState<number | null>(null);
  const [editProductForm, setEditProductForm] = useState<any>(null);
  const [editProductImage, setEditProductImage] = useState<File | null>(null);

  const [editMockId, setEditMockId] = useState<number | null>(null);
  const [editMockForm, setEditMockForm] = useState<{ title: string; description: string; subject: string; section: string; subsection?: string; duration: string; correctMarks: string; incorrectMarks: string; unattemptedMarks: string; isFree: boolean } | null>(null);
  const [editMockQuestions, setEditMockQuestions] = useState<any[]>([]);
  const [editMockQuestionImages, setEditMockQuestionImages] = useState<Record<number, string>>({});

  // Add Document form state
  const [docForm, setDocForm] = useState({ title: "", description: "", category: "notes", subcategory: "", price: "", thumbnailUrl: "" });
  const [amazonForm, setAmazonForm] = useState({ title: "", description: "", affiliateUrl: "", imageUrl: "", price: "" });
  const [mockTestForm, setMockTestForm] = useState({ title: "", description: "", subject: "", section: "", subsection: "", duration: "30", correctMarks: "4", incorrectMarks: "-1", unattemptedMarks: "0", isFree: false });
  const [jsonFile, setJsonFile] = useState<File | null>(null);
  const [parsedQuestions, setParsedQuestions] = useState<any[]>([]);
  const [questionImages, setQuestionImages] = useState<Record<number, string>>({});

  // Folders manager state
  interface FolderRow {
    id?: number;
    section: string;
    title: string;
    description: string;
    isPaid: number;
    price: number;
  }
  const [folderRows, setFolderRows] = useState<FolderRow[]>([]);
  const [folderLoading, setFolderLoading] = useState(false);
  const [folderForm, setFolderForm] = useState({ section: "", title: "", description: "", isPaid: false, price: "" });
  const [editingFolder, setEditingFolder] = useState<FolderRow | null>(null);
  const [editFolderForm, setEditFolderForm] = useState({ title: "", description: "", isPaid: false, price: "" });

  const allSections = useMemo(() => {
    const set = new Set<string>();
    (mockTests ?? []).forEach(t => { if (t.section) set.add(t.section); });
    folderRows.forEach(f => { if (f.section) set.add(f.section); });
    return Array.from(set).sort();
  }, [mockTests, folderRows]);

  const folderMap = useMemo(() => {
    const m = new Map<string, FolderRow>();
    folderRows.forEach(f => m.set(f.section, f));
    return m;
  }, [folderRows]);

  // References (Wikipedia-style multi-page articles uploaded as JSON)
  interface RefRow {
    id: number;
    slug: string;
    title: string;
    description: string;
    keywords: string;
    pageCount: number;
    pages?: any[];
    createdAt?: string;
  }
  const [refRows, setRefRows] = useState<RefRow[]>([]);
  const [refLoading, setRefLoading] = useState(false);
  const [refJsonFile, setRefJsonFile] = useState<File | null>(null);
  const [refParsed, setRefParsed] = useState<any | null>(null);
  const [refForm, setRefForm] = useState({ title: "", description: "", keywords: "", slug: "" });
  const [refSubmitting, setRefSubmitting] = useState(false);

  const loadRefs = async () => {
    setRefLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/reference-articles`);
      if (res.ok) setRefRows(await res.json());
    } catch {
      // ignore
    } finally {
      setRefLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "references") loadRefs();
  }, [activeTab]);

  const handleRefParse = async (file: File) => {
    setRefJsonFile(file);
    try {
      const json = JSON.parse(await file.text());
      setRefParsed(json);
      // Auto-fill editable fields if present.
      if (json.title) setRefForm((f) => ({ ...f, title: String(json.title) }));
      if (json.description) setRefForm((f) => ({ ...f, description: String(json.description) }));
      if (json.keywords) setRefForm((f) => ({ ...f, keywords: String(json.keywords) }));
      if (json.slug) setRefForm((f) => ({ ...f, slug: String(json.slug) }));
      toast({ title: "JSON parsed", description: `${(json.pages?.length ?? 0)} pages detected.` });
    } catch (err: any) {
      setRefParsed(null);
      toast({ title: "Invalid JSON", description: err.message, variant: "destructive" });
    }
  };

  const handleAddRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refParsed) {
      toast({ title: "Please upload a JSON file first", variant: "destructive" });
      return;
    }
    const slug =
      refForm.slug.trim() ||
      refParsed.slug ||
      refForm.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!slug) {
      toast({ title: "A slug is required", description: "Enter a slug or a title in the JSON.", variant: "destructive" });
      return;
    }
    const token = await adminToken();
    if (!token) {
      toast({ title: "Admin session expired", variant: "destructive" });
      return;
    }
    setRefSubmitting(true);
    const res = await fetch(`${API_BASE}/api/reference-articles`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        slug,
        title: refForm.title.trim() || refParsed.title || slug,
        description: refForm.description.trim() || refParsed.description || "",
        keywords: refForm.keywords.trim() || refParsed.keywords || "",
        pages: Array.isArray(refParsed.pages) ? refParsed.pages : [],
      }),
    });
    setRefSubmitting(false);
    if (res.ok) {
      toast({ title: "Reference published", description: `/references/${slug}` });
      setRefJsonFile(null);
      setRefParsed(null);
      setRefForm({ title: "", description: "", keywords: "", slug: "" });
      loadRefs();
    } else {
      const err = await res.json().catch(() => ({}));
      toast({ title: "Could not publish reference", description: err.error, variant: "destructive" });
    }
  };

  const handleDeleteRef = async (slug: string) => {
    const token = await adminToken();
    if (!token) return;
    const res = await fetch(`${API_BASE}/api/reference-articles/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok || res.status === 204) {
      toast({ title: "Reference deleted" });
      loadRefs();
    } else {
      toast({ title: "Could not delete reference", variant: "destructive" });
    }
  };

  const adminToken = async (): Promise<string | null> => {
    try {
      const { data } = await supabase.auth.getSession();
      return data?.session?.access_token ?? null;
    } catch {
      return null;
    }
  };

  const loadFolders = async () => {
    setFolderLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/mock-test-folders`);
      if (res.ok) {
        const data = await res.json();
        console.log("Fetched folders data:", data);
        setFolderRows(data);
      } else {
        const errorData = await res.json().catch(() => ({}));
        console.error("Failed to fetch folders:", errorData);
      }
    } catch (err) {
      console.error("Error fetching folders:", err);
    } finally {
      setFolderLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "folders") loadFolders();
  }, [activeTab]);

  const validateFolderPrice = (price: string) => {
    const priceNum = parseInt(price, 10);
    if (isNaN(priceNum) || priceNum < 1) {
      toast({ title: "Invalid price", description: "Price must be a positive number.", variant: "destructive" });
      return false;
    }
    return true;
  };

  const handleAddFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await adminToken();
    if (!token) {
      toast({ title: "Error", description: "Admin session expired. Please log in again.", variant: "destructive" });
      return;
    }

    if (folderForm.isPaid && !validateFolderPrice(folderForm.price)) {
      return;
    }

    const priceNum = parseInt(folderForm.price, 10) || 0;
    const res = await fetch(`${API_BASE}/api/mock-test-folders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        section: folderForm.section.trim(),
        title: folderForm.title.trim() || folderForm.section.trim(),
        description: folderForm.description.trim(),
        isPaid: folderForm.isPaid ? 1 : 0,
        price: priceNum,
      }),
    });

    if (res.ok) {
      toast({ title: "Folder saved" });
      setFolderForm({ section: "", title: "", description: "", isPaid: false, price: "" });
      loadFolders();
    } else {
      let errorMessage = "Unknown error occurred";
      try {
        const err = await res.json();
        console.error("API Error Response:", err);
        errorMessage = err.error || errorMessage;

        // Handle specific Razorpay or admin-related errors
        if (errorMessage.includes("Payment gateway") || errorMessage.includes("not configured")) {
          errorMessage = "Razorpay payment gateway is not configured. Please check your environment variables.";
        } else if (errorMessage.includes("Admin") || errorMessage.includes("authentication")) {
          errorMessage = "Admin authentication failed. Please log in again.";
        }
      } catch (err) {
        console.error("Error parsing API response:", err);
      }
      toast({ title: "Could not save folder", description: errorMessage, variant: "destructive" });
    }
  };

  const openEditFolder = (row: FolderRow) => {
    setEditingFolder(row);
    setEditFolderForm({
      title: row.title,
      description: row.description,
      isPaid: row.isPaid === 1,
      price: String(row.price ?? 0),
    });
  };

  const handleSaveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFolder) return;
    const token = await adminToken();
    if (!token) {
      toast({ title: "Error", description: "Admin session expired. Please log in again.", variant: "destructive" });
      return;
    }

    if (editFolderForm.isPaid && !validateFolderPrice(editFolderForm.price)) {
      return;
    }

    const res = await fetch(`${API_BASE}/api/mock-test-folders/${encodeURIComponent(editingFolder.section)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        title: editFolderForm.title,
        description: editFolderForm.description,
        isPaid: editFolderForm.isPaid ? 1 : 0,
        price: parseInt(editFolderForm.price, 10) || 0,
      }),
    });

    if (res.ok) {
      toast({ title: "Folder updated" });
      setEditingFolder(null);
      setEditFolderForm({ title: "", description: "", isPaid: false, price: "" });
      loadFolders();
    } else {
      let errorMessage = "Unknown error occurred";
      try {
        const err = await res.json();
        console.error("API Error Response:", err);
        errorMessage = err.error || errorMessage;
      } catch (err) {
        console.error("Error parsing API response:", err);
      }
      toast({ title: "Update failed", description: errorMessage, variant: "destructive" });
    }
  };

  const handleDeleteFolder = async (section: string) => {
    const token = await adminToken();
    const res = await fetch(`${API_BASE}/api/mock-test-folders/${encodeURIComponent(section)}`, {
      method: "DELETE",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (res.ok || res.status === 204) {
      toast({ title: "Folder deleted" });
      loadFolders();
    } else {
      toast({ title: "Could not delete folder", variant: "destructive" });
    }
  };
  
  // File upload state
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docWordFile, setDocWordFile] = useState<File | null>(null);
  const [docThumbnail, setDocThumbnail] = useState<File | null>(null);
  const [amazonImage, setAmazonImage] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleDeleteDoc = (id: number) => {
    deleteDoc.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Document deleted" });
        qc.invalidateQueries({ queryKey: getListDocumentsQueryKey({}) });
        qc.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
      },
    });
  };

  const handleDeleteProduct = (id: number) => {
    deleteProduct.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Product deleted" });
        qc.invalidateQueries({ queryKey: getListAmazonProductsQueryKey() });
      },
    });
  };

  const uploadFile = async (file: File, folder: string) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${folder}/${fileName}`;

    setUploadProgress(0);

    console.log(`Uploading file: ${file.name} to ${folder}/${fileName}`);

    const { error: uploadError, data } = await supabase.storage
      .from('uploads')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw uploadError;
    }

    console.log('Upload successful:', data);

    const { data: publicUrlData } = supabase.storage
      .from('uploads')
      .getPublicUrl(filePath);

    console.log('Public URL:', publicUrlData.publicUrl);

    setUploadProgress(100);

    return publicUrlData.publicUrl;
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setUploadProgress(0);

    console.log('Starting document upload with form data:', docForm);
    console.log('Files to upload:', { docFile: docFile?.name, docWordFile: docWordFile?.name, docThumbnail: docThumbnail?.name });

    try {
      let fileUrl = "";
      let wordFileUrl = "";
      let thumbnailUrl = "";

      // Upload document file if provided
      if (docFile) {
        setUploadProgress(20);
        console.log('Uploading document file...');
        fileUrl = await uploadFile(docFile, 'documents');
        console.log('Document file uploaded:', fileUrl);
        setUploadProgress(40);
      }

      // Upload Word file if provided
      if (docWordFile) {
        setUploadProgress(50);
        console.log('Uploading Word file...');
        wordFileUrl = await uploadFile(docWordFile, 'word-files');
        console.log('Word file uploaded:', wordFileUrl);
        setUploadProgress(60);
      }

      // Upload thumbnail if provided
      if (docThumbnail) {
        setUploadProgress(80);
        console.log('Uploading thumbnail...');
        thumbnailUrl = await uploadFile(docThumbnail, 'thumbnails');
        console.log('Thumbnail uploaded:', thumbnailUrl);
      }

      setUploadProgress(90);

      const docData = {
        title: docForm.title,
        description: docForm.description,
        category: docForm.category,
        subcategory: docForm.subcategory.trim() || null,
        fileType: "pdf",
        isFree: !wordFileUrl,
        price: wordFileUrl ? (parseInt(docForm.price, 10) || null) : null,
        fileUrl: fileUrl || null,
        wordFileUrl: wordFileUrl || null,
        thumbnailUrl: thumbnailUrl || null,
      };

      console.log('Creating document with data:', docData);

      createDoc.mutate({
        data: docData
      }, {
        onSuccess: () => {
          setUploadProgress(100);
          toast({ title: "Document added!" });
          setDocForm({ title: "", description: "", category: "notes", subcategory: "", price: "", thumbnailUrl: "" });
          setDocFile(null);
          setDocWordFile(null);
          setDocThumbnail(null);
          qc.invalidateQueries({ queryKey: getListDocumentsQueryKey({}) });
          qc.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
        },
        onError: (error) => {
          console.error('Error adding document:', error);
          toast({ title: "Error adding document", description: error.message, variant: "destructive" });
        },
      });
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 1000);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setUploadProgress(0);

    try {
      let imageUrl = amazonForm.imageUrl;

      // Upload image if provided
      if (amazonImage) {
        setUploadProgress(50);
        imageUrl = await uploadFile(amazonImage, 'amazon-products');
      }

      setUploadProgress(90);

      createProduct.mutate({
        data: {
          title: amazonForm.title,
          description: amazonForm.description,
          affiliateUrl: amazonForm.affiliateUrl,
          imageUrl: imageUrl || null,
          price: amazonForm.price || null,
        }
      }, {
        onSuccess: () => {
          setUploadProgress(100);
          toast({ title: "Product added!" });
          setAmazonForm({ title: "", description: "", affiliateUrl: "", imageUrl: "", price: "" });
          setAmazonImage(null);
          qc.invalidateQueries({ queryKey: getListAmazonProductsQueryKey() });
        },
        onError: (error) => {
          toast({ title: "Error adding product", description: error.message, variant: "destructive" });
        },
      });
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 1000);
    }
  };

  const handleDeleteMockTest = (id: number) => {
    deleteMockTest.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Mock test deleted" });
        qc.invalidateQueries({ queryKey: getListMockTestsQueryKey() });
      },
    });
  };

  const handleAddMockTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);

    try {
      if (parsedQuestions.length === 0) {
        if (!jsonFile) {
          toast({ title: "Please select a JSON file", variant: "destructive" });
          setUploading(false);
          return;
        }
        const jsonText = await jsonFile.text();
        const jsonData = JSON.parse(jsonText);
        let questionsArray: any[];
        
        if (Array.isArray(jsonData)) {
          questionsArray = jsonData;
        } else if (jsonData.questions && Array.isArray(jsonData.questions)) {
          questionsArray = jsonData.questions;
        } else {
          toast({ title: "Invalid JSON format", variant: "destructive" });
          setUploading(false);
          return;
        }
        
        const questions = questionsArray.map((q: any, index: number) => {
          let optionA = "", optionB = "", optionC = "", optionD = "";
          
          if (q.options && Array.isArray(q.options)) {
            q.options.forEach((opt: any) => {
              const optId = String(opt.optionId || opt.id || "").toUpperCase();
              const optText = opt.text || opt.content || opt.value || "";
              if (optId === "A") optionA = optText;
              if (optId === "B") optionB = optText;
              if (optId === "C") optionC = optText;
              if (optId === "D") optionD = optText;
            });
          } else {
            optionA = q.optionA || q.A || q.a || "";
            optionB = q.optionB || q.B || q.b || "";
            optionC = q.optionC || q.C || q.c || "";
            optionD = q.optionD || q.D || q.d || "";
          }

          // Numeric / integer question: no options, answer is the typed value — keep as-is.
          const hasOpts = optionA !== "" || optionB !== "" || optionC !== "" || optionD !== "";
          const correctAnswer = hasOpts
            ? String(q.correctAnswer || q.answer || q.correct || q.correct_option || "").toUpperCase()
            : String(q.correctAnswer ?? q.answer ?? q.correct ?? q.correct_option ?? "").trim();

          return {
            question: q.question || q.questionText || q.q || `Question ${index + 1}`,
            questionImage: q.questionImage || q.image || null,
            optionA,
            optionB,
            optionC,
            optionD,
            correctAnswer,
            solution: q.solution || q.explanation || null,
          };
        });

        submitMockTest(questions);
      } else {
        const questions = parsedQuestions.map((q, index: number) => {
          let optionA = "", optionB = "", optionC = "", optionD = "";

          if (q.options && Array.isArray(q.options)) {
            q.options.forEach((opt: any) => {
              const optId = String(opt.optionId || opt.id || "").toUpperCase();
              const optText = opt.text || opt.content || opt.value || "";
              if (optId === "A") optionA = optText;
              if (optId === "B") optionB = optText;
              if (optId === "C") optionC = optText;
              if (optId === "D") optionD = optText;
            });
          } else {
            optionA = q.optionA || q.A || q.a || "";
            optionB = q.optionB || q.B || q.b || "";
            optionC = q.optionC || q.C || q.c || "";
            optionD = q.optionD || q.D || q.d || "";
          }

          // Numeric / integer question: no options, answer is the typed value — keep as-is.
          const hasOpts = optionA !== "" || optionB !== "" || optionC !== "" || optionD !== "";
          const correctAnswer = hasOpts
            ? String(q.correctAnswer || q.answer || q.correct || q.correct_option || "").toUpperCase()
            : String(q.correctAnswer ?? q.answer ?? q.correct ?? q.correct_option ?? "").trim();

          return {
            section: q.section || mockTestForm.section || "General",
            question: q.question,
            questionImage: questionImages[index] || q.imageUrl || null,
            optionA,
            optionB,
            optionC,
            optionD,
            correctAnswer,
            solution: q.solution || q.explanation || null,
          };
        });

        submitMockTest(questions);
      }
    } catch (error: any) {
      toast({ title: "Error adding mock test", description: error.message, variant: "destructive" });
      setUploading(false);
    }
  };

  const submitMockTest = (questions: any[]) => {
    const payload = {
      title: mockTestForm.title,
      description: mockTestForm.description,
      subject: mockTestForm.subject,
      section: mockTestForm.section || "General",
      subsection: mockTestForm.subsection || undefined,
      duration: parseInt(mockTestForm.duration, 10),
      correctMarks: parseInt(mockTestForm.correctMarks, 10) || 4,
      incorrectMarks: parseInt(mockTestForm.incorrectMarks, 10) || -1,
      unattemptedMarks: parseInt(mockTestForm.unattemptedMarks, 10) || 0,
      isFree: mockTestForm.isFree ? 1 : 0,
      questions,
    };
    console.log("Submitting mock test payload:", payload);
    console.log("Questions count:", questions.length);
    console.log("First question:", questions[0]);
    
    createMockTest.mutate({
      data: payload
    }, {
      onSuccess: () => {
        toast({ title: "Mock test added!" });
        setMockTestForm({ title: "", description: "", subject: "", section: "", subsection: "", duration: "30", correctMarks: "4", incorrectMarks: "-1", unattemptedMarks: "0", isFree: false });
        setJsonFile(null);
        setParsedQuestions([]);
        setQuestionImages({});
        qc.invalidateQueries({ queryKey: getListMockTestsQueryKey() });
      },
      onError: (error: any) => {
        console.error("Mock test error:", error);
        toast({ title: "Error adding mock test", description: error.message || JSON.stringify(error), variant: "destructive" });
      },
      onSettled: () => {
        setUploading(false);
      }
    });
  };

  const handleParseJsonFile = async (file: File) => {
    setJsonFile(file);
    try {
      const text = await file.text();
      const jsonData = JSON.parse(text);
      let questionsArray: any[];
      
      if (Array.isArray(jsonData)) {
        questionsArray = jsonData;
      } else if (jsonData.questions && Array.isArray(jsonData.questions)) {
        questionsArray = jsonData.questions;
      } else {
        toast({ title: "Invalid JSON", description: "JSON must be an array of questions or contain a 'questions' array", variant: "destructive" });
        setParsedQuestions([]);
        return;
      }

      const parsed = questionsArray.map((q: any, index: number) => ({
        question: q.question || q.questionText || q.q || `Question ${index + 1}`,
        hasImage: !!q.questionImage || !!q.image,
        imageUrl: q.questionImage || q.image || null,
        section: q.section || null,
        options: q.options || [],
        correctAnswer: q.correctAnswer || q.answer || q.correct || "",
      }));

      setParsedQuestions(parsed);
      toast({ title: `Parsed ${parsed.length} questions` });
    } catch (error: any) {
      toast({ title: "Error parsing JSON", description: error.message, variant: "destructive" });
      setParsedQuestions([]);
    }
  };

  const handleQuestionImageUpload = async (index: number, file: File) => {
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      setQuestionImages(prev => ({ ...prev, [index]: base64 }));
      setParsedQuestions(prev => prev.map((q, i) => i === index ? { ...q, hasImage: true, imageUrl: base64 } : q));
    } catch (error: any) {
      toast({ title: "Error uploading image", description: error.message, variant: "destructive" });
    }
  };

  const handleRemoveQuestionImage = (index: number) => {
    setQuestionImages(prev => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    setParsedQuestions(prev => prev.map((q, i) => i === index ? { ...q, hasImage: false, imageUrl: null } : q));
  };

  const openEditDoc = (doc: any) => {
    setEditDocId(doc.id);
    setEditDocForm({ ...doc, price: doc.price ? String(doc.price) : "" });
    setEditDocFile(null);
    setEditDocWordFile(null);
    setEditDocThumbnail(null);
  };

  const openEditProduct = (p: any) => {
    setEditProductId(p.id);
    setEditProductForm({ ...p, price: p.price ? String(p.price) : "" });
    setEditProductImage(null);
  };

  const openEditMock = (test: any) => {
    setEditMockId(test.id);
    setEditMockForm({ title: test.title, description: test.description ?? "", subject: test.subject, section: test.section, subsection: test.subsection ?? undefined, duration: String(test.duration), correctMarks: String(test.correctMarks), incorrectMarks: String(test.incorrectMarks), unattemptedMarks: String(test.unattemptedMarks), isFree: test.isFree === 1 });
    setEditMockQuestions(test.questions ?? []);
    setEditMockQuestionImages({});
  };

  const cancelEditDoc = () => { setEditDocId(null); setEditDocForm(null); setEditDocFile(null); setEditDocWordFile(null); setEditDocThumbnail(null); };
  const cancelEditProduct = () => { setEditProductId(null); setEditProductForm(null); setEditProductImage(null); };
  const cancelEditMock = () => { setEditMockId(null); setEditMockForm(null); setEditMockQuestions([]); setEditMockQuestionImages({}); };

  const handleSaveDoc = async () => {
    if (!editDocId || !editDocForm) return;
    setUploading(true);
    try {
      let fileUrl = editDocForm.fileUrl ?? null;
      let wordFileUrl = editDocForm.wordFileUrl ?? null;
      let thumbnailUrl = editDocForm.thumbnailUrl ?? null;
      if (editDocFile) fileUrl = await uploadFile(editDocFile, 'documents');
      if (editDocWordFile) wordFileUrl = await uploadFile(editDocWordFile, 'word-files');
      if (editDocThumbnail) thumbnailUrl = await uploadFile(editDocThumbnail, 'thumbnails');

      const data = {
        title: editDocForm.title,
        description: editDocForm.description,
        category: editDocForm.category,
        subcategory: (editDocForm as any).subcategory?.trim() || null,
        fileType: "pdf",
        isFree: !wordFileUrl,
        price: wordFileUrl ? (parseInt(editDocForm.price, 10) || null) : null,
        fileUrl,
        wordFileUrl,
        thumbnailUrl,
      };

      updateDoc.mutate({ id: editDocId, data }, {
        onSuccess: () => {
          toast({ title: "Document updated" });
          cancelEditDoc();
          qc.invalidateQueries({ queryKey: getListDocumentsQueryKey({}) });
          qc.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
        },
        onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
        onSettled: () => setUploading(false),
      });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
      setUploading(false);
    }
  };

  const handleSaveProduct = async () => {
    if (!editProductId || !editProductForm) return;
    setUploading(true);
    try {
      let imageUrl = editProductForm.imageUrl ?? "";
      if (editProductImage) imageUrl = await uploadFile(editProductImage, 'amazon-products');

      updateProduct.mutate({ id: editProductId, data: { title: editProductForm.title, description: editProductForm.description, affiliateUrl: editProductForm.affiliateUrl, imageUrl: imageUrl || null, price: editProductForm.price ? String(editProductForm.price) : null } }, {
        onSuccess: () => {
          toast({ title: "Product updated" });
          cancelEditProduct();
          qc.invalidateQueries({ queryKey: getListAmazonProductsQueryKey() });
        },
        onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
        onSettled: () => setUploading(false),
      });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
      setUploading(false);
    }
  };

  const handleSaveMock = async () => {
    if (!editMockId || !editMockForm) return;
    setUploading(true);
    try {
      const payload = {
        title: editMockForm.title,
        description: editMockForm.description,
        subject: editMockForm.subject,
        section: editMockForm.section || "General",
        subsection: editMockForm.subsection || undefined,
        duration: parseInt(editMockForm.duration, 10),
        correctMarks: parseInt(editMockForm.correctMarks, 10) || 4,
        incorrectMarks: parseInt(editMockForm.incorrectMarks, 10) || -1,
        unattemptedMarks: parseInt(editMockForm.unattemptedMarks, 10) || 0,
        isFree: editMockForm.isFree ? 1 : 0,
        questions: editMockQuestions.map((q, index) => {
          let optionA = "", optionB = "", optionC = "", optionD = "";
          if (q.options && Array.isArray(q.options)) {
            q.options.forEach((opt: any) => {
              const optId = String(opt.optionId || opt.id || "").toUpperCase();
              const optText = opt.text || opt.content || opt.value || "";
              if (optId === "A") optionA = optText;
              if (optId === "B") optionB = optText;
              if (optId === "C") optionC = optText;
              if (optId === "D") optionD = optText;
            });
          } else {
            optionA = q.optionA || q.A || q.a || "";
            optionB = q.optionB || q.B || q.b || "";
            optionC = q.optionC || q.C || q.c || "";
            optionD = q.optionD || q.D || q.d || "";
          }
          // Numeric / integer question: no options, answer is the typed value — keep as-is.
          const hasOpts = optionA !== "" || optionB !== "" || optionC !== "" || optionD !== "";
          return {
            question: q.question || q.questionText || q.q || `Question ${index + 1}`,
            questionImage: editMockQuestionImages[index] || q.questionImage || q.imageUrl || null,
            section: q.section || null,
            optionA, optionB, optionC, optionD,
            correctAnswer: hasOpts
              ? String(q.correctAnswer || q.answer || q.correct || q.correct_option || "").toUpperCase()
              : String(q.correctAnswer ?? q.answer ?? q.correct ?? q.correct_option ?? "").trim(),
            solution: q.solution || q.explanation || null,
          };
        }),
      };

      updateMockTest.mutate({ id: editMockId, data: payload }, {
        onSuccess: () => {
          toast({ title: "Mock test updated" });
          cancelEditMock();
          qc.invalidateQueries({ queryKey: getListMockTestsQueryKey() });
        },
        onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
        onSettled: () => setUploading(false),
      });
    } catch (err: any) {
      toast({ title: "Update failed", description: err.message, variant: "destructive" });
      setUploading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setLocation("/");
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 bg-sidebar text-sidebar-foreground flex flex-col">
        <div className="flex items-center gap-2 px-5 h-14 border-b border-sidebar-border shrink-0">
          <img src="/logo.png" alt="OkSchool" className="h-5 w-5" />
          <span className="font-serif font-bold text-base">Bucket Channel</span>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === id ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
              data-testid={`sidebar-${id}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-sidebar-border space-y-2 shrink-0">
          <Link href="/">
            <button className="w-full flex items-center gap-2 px-3 py-2 text-sm text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors rounded-lg">
              <Eye className="h-4 w-4" /> View Site
            </button>
          </Link>
          <button onClick={handleSignOut} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors rounded-lg" data-testid="button-signout">
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <div className="px-8 py-6">

          {/* Overview */}
          {activeTab === "overview" && (
            <div>
              <h1 className="font-serif text-2xl font-bold mb-6">Dashboard</h1>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {[
                  { label: "Total Views", value: stats?.totalViews ?? 0, icon: Eye },
                  { label: "PDF Downloads", value: stats?.pdfDownloads ?? 0, icon: Download },
                  { label: "Word Downloads", value: stats?.wordDownloads ?? 0, icon: Download },
                  { label: "Documents", value: stats?.totalDocuments ?? 0, icon: FileText },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label} className="bg-card border border-card-border rounded-xl p-5">
                    <Icon className="h-5 w-5 text-muted-foreground mb-2" />
                    <div className="text-3xl font-bold text-foreground">{value}</div>
                    <div className="text-sm text-muted-foreground mt-1">{label}</div>
                  </div>
                ))}
              </div>

              <div className="bg-card border border-card-border rounded-xl p-6 mb-6">
                <h2 className="font-serif text-lg font-semibold mb-4">Recent Documents</h2>
                {stats?.recentDocuments?.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No documents yet.</p>
                ) : (
                  <div className="space-y-2">
                    {stats?.recentDocuments?.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between py-2 border-b last:border-0">
                        <div>
                          <p className="font-medium text-sm">{doc.title}</p>
                          <p className="text-xs text-muted-foreground capitalize">{doc.category.replace(/-/g, " ")} &bull; {doc.viewCount}v &bull; {doc.pdfDownloads} PDF</p>
                        </div>
                        <Badge className={doc.isFree ? "bg-green-100 text-green-700" : "bg-primary text-primary-foreground"}>
                          {doc.isFree ? "FREE" : `₹${doc.price}`}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-card border border-card-border rounded-xl p-6">
                <h2 className="font-serif text-lg font-semibold mb-4">Site Sections</h2>
                <div className="flex flex-wrap gap-2">
                  {stats?.sectionCounts?.map(({ category, count }) => (
                    <span key={category} className="bg-muted text-foreground text-xs px-3 py-1.5 rounded-full font-medium">
                      {CATEGORY_LABELS[category] ?? category} &bull; {count} {category === "materials" ? "items" : "docs"}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Documents */}
          {activeTab === "documents" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h1 className="font-serif text-2xl font-bold">Documents</h1>
              </div>

              {/* Add document form */}
              <div className="bg-card border border-card-border rounded-xl p-6 mb-6">
                <h2 className="font-semibold mb-4 flex items-center gap-2"><Plus className="h-4 w-4" /> Add Document</h2>
                <form onSubmit={handleAddDoc} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <Label htmlFor="doc-title">Title *</Label>
                    <Input id="doc-title" placeholder="Document name" value={docForm.title} onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))} className="mt-1" data-testid="input-doc-title" required />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="doc-desc">Description</Label>
                    <Input id="doc-desc" placeholder="Brief description" value={docForm.description} onChange={(e) => setDocForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="doc-cat">Category</Label>
                    <select id="doc-cat" value={docForm.category} onChange={(e) => setDocForm((f) => ({ ...f, category: e.target.value }))} className="mt-1 w-full border border-input rounded-md px-3 py-2 text-sm bg-background" data-testid="select-doc-category">
                      {Object.entries(CATEGORY_LABELS).filter(([k]) => k !== "materials").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="doc-subcat">Subcategory (optional)</Label>
                    <Input
                      id="doc-subcat"
                      placeholder="e.g. CBSE, ICSE, Class 12 Physics"
                      value={docForm.subcategory}
                      onChange={(e) => setDocForm((f) => ({ ...f, subcategory: e.target.value }))}
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Shows as a tappable chip on the website. Leave empty to keep no subcategory.</p>
                  </div>
                  <div>
                    <Label htmlFor="doc-file">Upload PDF File *</Label>
                    <Input 
                      id="doc-file" 
                      type="file" 
                      required
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)} 
                      className="mt-1" 
                      accept=".pdf"
                    />
                  </div>
                  <div>
                    <Label htmlFor="doc-word-file">Upload Word File (Optional)</Label>
                    <Input 
                      id="doc-word-file" 
                      type="file" 
                      onChange={(e) => {
                        setDocWordFile(e.target.files?.[0] || null);
                        if (e.target.files?.[0]) {
                          setDocForm((f) => ({ ...f, price: f.price || "" }));
                        }
                      }} 
                      className="mt-1" 
                      accept=".doc,.docx"
                    />
                    {docWordFile && (
                      <Input 
                        placeholder="Word file price (₹)" 
                        value={docForm.price} 
                        onChange={(e) => setDocForm((f) => ({ ...f, price: e.target.value }))} 
                        className="mt-2 w-full" 
                        type="number" 
                        data-testid="input-doc-price"
                      />
                    )}
                  </div>
                  <div>
                    <Label htmlFor="doc-thumb-file">Upload Thumbnail</Label>
                    <Input 
                      id="doc-thumb-file" 
                      type="file" 
                      onChange={(e) => setDocThumbnail(e.target.files?.[0] || null)} 
                      className="mt-1" 
                      accept="image/*"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit" disabled={createDoc.isPending || uploading} data-testid="button-add-doc">
                      {uploading ? "Uploading..." : createDoc.isPending ? "Adding..." : "Add Document"}
                    </Button>
                  </div>
                  {uploading && (
                    <div className="sm:col-span-2">
                      <Progress value={uploadProgress} className="h-2" />
                      <p className="text-xs text-muted-foreground mt-1">Uploading... {uploadProgress}%</p>
                    </div>
                  )}
                </form>
              </div>

              {/* Edit document form */}
              {editDocId && editDocForm && (
                <div className="bg-card border border-primary/50 rounded-xl p-6 mb-6">
                  <h2 className="font-semibold mb-4 flex items-center gap-2"><Edit2 className="h-4 w-4" /> Edit Document</h2>
                  <form onSubmit={handleSaveDoc} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <Label htmlFor="edit-doc-title">Title *</Label>
                      <Input id="edit-doc-title" placeholder="Document name" value={editDocForm.title} onChange={(e) => setEditDocForm({ ...editDocForm, title: e.target.value })} className="mt-1" required />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="edit-doc-desc">Description</Label>
                      <Input id="edit-doc-desc" placeholder="Brief description" value={editDocForm.description} onChange={(e) => setEditDocForm({ ...editDocForm, description: e.target.value })} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="edit-doc-cat">Category</Label>
                      <Input id="edit-doc-cat" value={editDocForm.category} onChange={(e) => setEditDocForm({ ...editDocForm, category: e.target.value })} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="edit-doc-subcat">Subcategory (optional)</Label>
                      <Input
                        id="edit-doc-subcat"
                        placeholder="e.g. CBSE, ICSE, Class 12 Physics"
                        value={(editDocForm as any).subcategory ?? ""}
                        onChange={(e) => setEditDocForm({ ...editDocForm, subcategory: e.target.value })}
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <div className="text-xs text-muted-foreground mb-2">Current PDF: {editDocForm.fileUrl ?? "none"}</div>
                      <Label htmlFor="edit-doc-file">Replace PDF File</Label>
                      <Input id="edit-doc-file" type="file" accept=".pdf" onChange={(e) => setEditDocFile(e.target.files?.[0] || null)} className="mt-1" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-2">Current Word: {editDocForm.wordFileUrl ?? "none"}</div>
                      <Label htmlFor="edit-doc-word-file">Replace Word File</Label>
                      <Input id="edit-doc-word-file" type="file" accept=".doc,.docx" onChange={(e) => {
                        setEditDocWordFile(e.target.files?.[0] || null);
                        if (e.target.files?.[0]) setEditDocForm({ ...editDocForm, price: editDocForm.price || "" });
                      }} className="mt-1" />
                      {editDocWordFile && (
                        <Input placeholder="Word file price (₹)" value={editDocForm.price} onChange={(e) => setEditDocForm({ ...editDocForm, price: e.target.value })} className="mt-2 w-full" type="number" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-2">Current Thumbnail: {editDocForm.thumbnailUrl ?? "none"}</div>
                      <Label htmlFor="edit-doc-thumb-file">Replace Thumbnail</Label>
                      <Input id="edit-doc-thumb-file" type="file" accept="image/*" onChange={(e) => setEditDocThumbnail(e.target.files?.[0] || null)} className="mt-1" />
                    </div>
                    <div className="sm:col-span-2 flex items-end gap-2">
                      <Button type="button" onClick={cancelEditDoc} variant="outline">Cancel</Button>
                      <Button type="submit" disabled={updateDoc.isPending || uploading} data-testid="button-save-doc">
                        {updateDoc.isPending ? "Saving..." : "Save Changes"}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
              {/* Documents table */}
              <div className="bg-card border border-card-border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="text-left px-4 py-3">Title</th>
                      <th className="text-left px-4 py-3 hidden sm:table-cell">Category</th>
                      <th className="text-left px-4 py-3">Word Price</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(docs ?? []).map((doc) => (
                      <tr key={doc.id} className="hover:bg-muted/40 transition-colors" data-testid={`row-doc-${doc.id}`}>
                        <td className="px-4 py-3 font-medium text-foreground line-clamp-1">{doc.title}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell capitalize">{doc.category.replace(/-/g, " ")}</td>
                        <td className="px-4 py-3">
                          <Badge className={!doc.wordFileUrl ? "bg-green-100 text-green-700 text-xs" : "bg-primary/10 text-primary text-xs"}>
                            {!doc.wordFileUrl ? "PDF Only" : `₹${doc.price ?? 0}`}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <button onClick={() => openEditDoc(doc)} className="text-primary hover:text-primary/80 transition-colors" data-testid={`button-edit-doc-${doc.id}`}>
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleDeleteDoc(doc.id)} className="text-muted-foreground hover:text-destructive transition-colors" data-testid={`button-delete-doc-${doc.id}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(docs ?? []).length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No documents yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Materials */}
          {activeTab === "materials" && (
            <div>
              <h1 className="font-serif text-2xl font-bold mb-6">Amazon Products</h1>

              {/* Add product form */}
              <div className="bg-card border border-card-border rounded-xl p-6 mb-6">
                <h2 className="font-semibold mb-4 flex items-center gap-2"><Plus className="h-4 w-4" /> Add Amazon Product</h2>
                <form onSubmit={handleAddProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <Label htmlFor="az-title">Title *</Label>
                    <Input id="az-title" placeholder="Product name" value={amazonForm.title} onChange={(e) => setAmazonForm((f) => ({ ...f, title: e.target.value }))} className="mt-1" required data-testid="input-amazon-title" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="az-desc">Description</Label>
                    <Input id="az-desc" placeholder="Brief description" value={amazonForm.description} onChange={(e) => setAmazonForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="az-url">Amazon Affiliate URL *</Label>
                    <Input id="az-url" placeholder="https://amazon.in/..." value={amazonForm.affiliateUrl} onChange={(e) => setAmazonForm((f) => ({ ...f, affiliateUrl: e.target.value }))} className="mt-1" required data-testid="input-amazon-url" />
                  </div>
                  <div>
                    <Label htmlFor="az-img-file">Upload Image</Label>
                    <Input 
                      id="az-img-file" 
                      type="file" 
                      onChange={(e) => setAmazonImage(e.target.files?.[0] || null)} 
                      className="mt-1" 
                      accept="image/*"
                    />
                  </div>
                  <div>
                    <Label htmlFor="az-price">Price</Label>
                    <Input id="az-price" placeholder="₹499" value={amazonForm.price} onChange={(e) => setAmazonForm((f) => ({ ...f, price: e.target.value }))} className="mt-1" data-testid="input-amazon-price" />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit" disabled={createProduct.isPending || uploading} data-testid="button-add-product">
                      {uploading ? "Uploading..." : createProduct.isPending ? "Adding..." : "Add Product"}
                    </Button>
                  </div>
                  {uploading && (
                    <div className="sm:col-span-2">
                      <Progress value={uploadProgress} className="h-2" />
                      <p className="text-xs text-muted-foreground mt-1">Uploading... {uploadProgress}%</p>
                    </div>
                  )}
                </form>
              </div>

              {/* Edit product form */}
              {editProductId && editProductForm && (
                <div className="bg-card border border-primary/50 rounded-xl p-6 mb-6">
                  <h2 className="font-semibold mb-4 flex items-center gap-2"><Edit2 className="h-4 w-4" /> Edit Product</h2>
                  <form onSubmit={handleSaveProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <Label htmlFor="edit-product-title">Title *</Label>
                      <Input id="edit-product-title" value={editProductForm.title} onChange={(e) => setEditProductForm({ ...editProductForm, title: e.target.value })} className="mt-1" required />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="edit-product-desc">Description</Label>
                      <Input id="edit-product-desc" value={editProductForm.description} onChange={(e) => setEditProductForm({ ...editProductForm, description: e.target.value })} className="mt-1" />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="edit-product-affiliate">Affiliate URL</Label>
                      <Input id="edit-product-affiliate" placeholder="https://amzn.to/..." value={editProductForm.affiliateUrl} onChange={(e) => setEditProductForm({ ...editProductForm, affiliateUrl: e.target.value })} className="mt-1" />
                    </div>
                    <div className="sm:col-span-2">
                      <div className="text-xs text-muted-foreground mb-2">Current Image: {editProductForm.imageUrl ?? "none"}</div>
                      <Label htmlFor="edit-product-image">Replace Image</Label>
                      <Input id="edit-product-image" type="file" accept="image/*" onChange={(e) => setEditProductImage(e.target.files?.[0] || null)} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="edit-product-price">Price (₹)</Label>
                      <Input id="edit-product-price" placeholder="499" value={editProductForm.price} onChange={(e) => setEditProductForm({ ...editProductForm, price: e.target.value })} className="mt-1" type="number" />
                    </div>
                    <div className="sm:col-span-2 flex items-end gap-2">
                      <Button type="button" onClick={cancelEditProduct} variant="outline">Cancel</Button>
                      <Button type="submit" disabled={updateProduct.isPending || uploading} data-testid="button-save-product">
                        {updateProduct.isPending ? "Saving..." : "Save Changes"}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
              {/* Products table */}
              <div className="bg-card border border-card-border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="text-left px-4 py-3">Title</th>
                      <th className="text-left px-4 py-3 hidden md:table-cell">Price</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(products ?? []).map((p) => (
                      <tr key={p.id} className="hover:bg-muted/40 transition-colors" data-testid={`row-amazon-${p.id}`}>
                        <td className="px-4 py-3 font-medium text-foreground">{p.title}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{p.price ?? "—"}</td>
                        <td className="px-4 py-3">
                          <button onClick={() => openEditProduct(p)} className="text-primary hover:text-primary/80 transition-colors" data-testid={`button-edit-amazon-${p.id}`}>
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleDeleteProduct(p.id)} className="text-muted-foreground hover:text-destructive transition-colors" data-testid={`button-delete-amazon-${p.id}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(products ?? []).length === 0 && (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">No products yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Mock Tests */}
          {activeTab === "mock-tests" && (
            <div>
              <h1 className="font-serif text-2xl font-bold mb-6">Mock Tests</h1>

              {/* Add mock test form */}
              <div className="bg-card border border-card-border rounded-xl p-6 mb-6">
                <h2 className="font-semibold mb-4 flex items-center gap-2"><Plus className="h-4 w-4" /> Add Mock Test</h2>
                <form onSubmit={handleAddMockTest} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <Label htmlFor="mt-title">Title *</Label>
                    <Input id="mt-title" placeholder="Test name" value={mockTestForm.title} onChange={(e) => setMockTestForm((f) => ({ ...f, title: e.target.value }))} className="mt-1" required />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="mt-desc">Description</Label>
                    <Input id="mt-desc" placeholder="Brief description" value={mockTestForm.description} onChange={(e) => setMockTestForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="mt-subject">Subject *</Label>
                    <Input id="mt-subject" placeholder="Physics, Chemistry, etc." value={mockTestForm.subject} onChange={(e) => setMockTestForm((f) => ({ ...f, subject: e.target.value }))} className="mt-1" required />
                  </div>
                  <div>
                    <Label htmlFor="mt-section">Section / Exam *</Label>
                    <Input id="mt-section" list="section-list" placeholder="e.g. JEE, NEET, CBSE" value={mockTestForm.section} onChange={(e) => setMockTestForm((f) => ({ ...f, section: e.target.value }))} className="mt-1" required />
                    <datalist id="section-list">
                      {[...new Set((mockTests ?? []).map(t => t.section))].map(section => (
                        <option key={section} value={section} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <Label htmlFor="mt-subsection">Subsection / Chapter (Optional)</Label>
                    <Input id="mt-subsection" list="subsection-list" placeholder="e.g. Thermodynamics, Organic Chemistry" value={mockTestForm.subsection} onChange={(e) => setMockTestForm((f) => ({ ...f, subsection: e.target.value }))} className="mt-1" />
                    <datalist id="subsection-list">
                      {[...new Set((mockTests ?? []).map(t => t.subsection).filter((s): s is string => !!s))].map(subsection => (
                        <option key={subsection} value={subsection} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <Label htmlFor="mt-duration">Duration (minutes) *</Label>
                    <Input id="mt-duration" type="number" placeholder="30" value={mockTestForm.duration} onChange={(e) => setMockTestForm((f) => ({ ...f, duration: e.target.value }))} className="mt-1" required />
                  </div>
                  <div>
                    <label htmlFor="mt-free" className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        id="mt-free"
                        type="checkbox"
                        checked={mockTestForm.isFree}
                        onChange={(e) => setMockTestForm((f) => ({ ...f, isFree: e.target.checked }))}
                        className="h-4 w-4 rounded accent-emerald-600"
                      />
                      <span className="text-sm text-muted-foreground">Free preview (open even inside a paid folder)</span>
                    </label>
                  </div>
                  <div>
                    <Label htmlFor="mt-correct">Correct Answer Marks *</Label>
                    <Input id="mt-correct" type="number" placeholder="4" value={mockTestForm.correctMarks} onChange={(e) => setMockTestForm((f) => ({ ...f, correctMarks: e.target.value }))} className="mt-1" required />
                  </div>
                  <div>
                    <Label htmlFor="mt-incorrect">Incorrect Answer Marks *</Label>
                    <Input id="mt-incorrect" type="number" placeholder="-1" value={mockTestForm.incorrectMarks} onChange={(e) => setMockTestForm((f) => ({ ...f, incorrectMarks: e.target.value }))} className="mt-1" required />
                  </div>
                  <div>
                    <Label htmlFor="mt-unattempted">Unattempted Marks *</Label>
                    <Input id="mt-unattempted" type="number" placeholder="0" value={mockTestForm.unattemptedMarks} onChange={(e) => setMockTestForm((f) => ({ ...f, unattemptedMarks: e.target.value }))} className="mt-1" required />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="mt-json">Questions JSON File *</Label>
                    <Input 
                      id="mt-json" 
                      type="file" 
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        if (file) {
                          handleParseJsonFile(file);
                        } else {
                          setJsonFile(null);
                          setParsedQuestions([]);
                        }
                      }} 
                      className="mt-1" 
                      accept=".json"
                      required={parsedQuestions.length === 0}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Upload a JSON file with questions. Supports images via "questionImage" field. Format: array of objects with question, options, correctAnswer, and solution fields. Numerical/integer questions (NTA-style) omit "options" entirely and set "correctAnswer" to the typed value.
                    </p>
                    <details className="mt-3">
                      <summary className="text-xs text-primary cursor-pointer hover:underline">View JSON format example</summary>
                      <pre className="mt-2 bg-muted rounded-lg p-3 text-xs overflow-x-auto text-muted-foreground">
{`[
  {
    "question": "How many blocks of wood planks are obtained by crafting a single log?",
    "questionImage": "https://example.com/images/crafting-table.png",
    "options": [
      { "optionId": "A", "text": "2" },
      { "optionId": "B", "text": "4" },
      { "optionId": "C", "text": "6" },
      { "optionId": "D", "text": "8" }
    ],
    "correctAnswer": "B",
    "solution": "One log crafts into 4 wooden planks."
  },
  {
    "question": "Identify the structure shown below:",
    "questionImage": "https://example.com/images/cell-diagram.jpg",
    "options": [
      { "optionId": "A", "text": "Mitochondria" },
      { "optionId": "B", "text": "Nucleus" },
      { "optionId": "C", "text": "Ribosome" },
      { "optionId": "D", "text": "Golgi Apparatus" }
    ],
    "correctAnswer": "B",
    "solution": "The image shows the nucleus with its double membrane."
  },
  {
    "question": "What is the value of 2^10 + 259? (Numerical/integer question — omit 'options' and set 'correctAnswer' to the numeric value)",
    "correctAnswer": "1283",
    "solution": "2^10 = 1024, so 1024 + 259 = 1283."
  }
]`}
                      </pre>
                    </details>

                    {parsedQuestions.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <h3 className="font-semibold text-sm mb-3">
                          Question Images ({parsedQuestions.length} questions parsed)
                        </h3>
                        <p className="text-xs text-muted-foreground mb-3">
                          Select which questions have images/diagrams and upload them. Questions without images will show as text-only.
                        </p>
                        <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
                          {parsedQuestions.map((q, index) => (
                            <div key={index} className="flex items-start gap-3 bg-muted/30 rounded-lg p-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-xs font-medium text-primary shrink-0">Q{index + 1}</span>
                                  <label className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={q.hasImage}
                                      onChange={(e) => {
                                        setParsedQuestions(prev => prev.map((item, i) => 
                                          i === index ? { ...item, hasImage: e.target.checked } : item
                                        ));
                                        if (!e.target.checked) {
                                          handleRemoveQuestionImage(index);
                                        }
                                      }}
                                      className="h-3.5 w-3.5 rounded"
                                    />
                                    <span className="text-xs text-foreground">Has Image</span>
                                  </label>
                                </div>
                                <p className="text-xs text-muted-foreground truncate pr-4">{q.question}</p>
                                <div className="flex items-center gap-2 mt-2">
                                  <label className="text-xs text-muted-foreground shrink-0">Section:</label>
                                  <input
                                    type="text"
                                    value={q.section || ""}
                                    onChange={(e) => setParsedQuestions(prev => prev.map((item, i) => i === index ? { ...item, section: e.target.value } : item))}
                                    placeholder="e.g. Physics"
                                    className="text-xs border border-input px-2 py-1 rounded bg-background"
                                  />
                                </div>
                                {q.hasImage && !questionImages[index] && (
                                  <div className="mt-2">
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleQuestionImageUpload(index, file);
                                      }}
                                      className="text-xs file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:bg-primary file:text-primary-foreground"
                                    />
                                  </div>
                                )}
                                {questionImages[index] && (
                                  <div className="mt-2 flex items-center gap-2">
                                    <img src={questionImages[index]} alt={`Q${index + 1}`} className="h-10 w-10 object-cover rounded border" />
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveQuestionImage(index)}
                                      className="text-xs text-destructive hover:underline"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit" disabled={createMockTest.isPending || uploading}>
                      {uploading ? "Creating..." : createMockTest.isPending ? "Adding..." : "Add Mock Test"}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Edit mock test form */}
              {editMockId && editMockForm && (
                <div className="bg-card border border-primary/50 rounded-xl p-6 mb-6">
                  <h2 className="font-semibold mb-4 flex items-center gap-2"><Edit2 className="h-4 w-4" /> Edit Mock Test</h2>
                  <form onSubmit={handleSaveMock} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="edit-mock-title">Title *</Label>
                        <Input id="edit-mock-title" value={editMockForm.title} onChange={(e) => setEditMockForm({ ...editMockForm, title: e.target.value })} className="mt-1" required />
                      </div>
                      <div>
                        <Label htmlFor="edit-mock-subject">Subject</Label>
                        <Input id="edit-mock-subject" value={editMockForm.subject} onChange={(e) => setEditMockForm({ ...editMockForm, subject: e.target.value })} className="mt-1" />
                      </div>
                      <div>
                        <Label htmlFor="edit-mock-section">Section</Label>
                        <Input id="edit-mock-section" value={editMockForm.section} onChange={(e) => setEditMockForm({ ...editMockForm, section: e.target.value })} className="mt-1" />
                      </div>
                      <div>
                        <Label htmlFor="edit-mock-duration">Duration (min)</Label>
                        <Input id="edit-mock-duration" type="number" value={editMockForm.duration} onChange={(e) => setEditMockForm({ ...editMockForm, duration: e.target.value })} className="mt-1" />
                      </div>
                      <div>
                        <Label htmlFor="edit-mock-correct">Correct Marks</Label>
                        <Input id="edit-mock-correct" type="number" value={editMockForm.correctMarks} onChange={(e) => setEditMockForm({ ...editMockForm, correctMarks: e.target.value })} className="mt-1" />
                      </div>
                      <div>
                        <Label htmlFor="edit-mock-incorrect">Incorrect Marks</Label>
                        <Input id="edit-mock-incorrect" type="number" value={editMockForm.incorrectMarks} onChange={(e) => setEditMockForm({ ...editMockForm, incorrectMarks: e.target.value })} className="mt-1" />
                      </div>
                      <div>
                        <Label htmlFor="edit-mock-unattempted">Unattempted Marks</Label>
                        <Input id="edit-mock-unattempted" type="number" value={editMockForm.unattemptedMarks} onChange={(e) => setEditMockForm({ ...editMockForm, unattemptedMarks: e.target.value })} className="mt-1" />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="edit-mock-desc">Description</Label>
                      <Input id="edit-mock-desc" className="mt-1" value={editMockForm.description} onChange={(e) => setEditMockForm({ ...editMockForm, description: e.target.value })} />
                    </div>

                    <div>
                      <label htmlFor="edit-mock-free" className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          id="edit-mock-free"
                          type="checkbox"
                          checked={editMockForm.isFree}
                          onChange={(e) => setEditMockForm({ ...editMockForm, isFree: e.target.checked })}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        <span className="text-sm text-muted-foreground">Free preview (open even inside a paid folder)</span>
                      </label>
                    </div>

                    <div className="pt-4 border-t">
                      <h3 className="font-medium mb-2 flex items-center gap-2">Questions<span className="text-xs text-muted-foreground font-normal">({editMockQuestions.length})</span></h3>
                      <div className="space-y-3">
                        {editMockQuestions.map((q, index) => (
                          <div key={index} className="border border-card-border rounded-xl p-3 sm:p-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                              <div className="sm:col-span-2">
                                <Label>Question</Label>
                                <Input value={q.question || ""} onChange={(e) => setEditMockQuestions(prev => prev.map((p, i) => i === index ? { ...p, question: e.target.value } : p))} className="mt-1" />
                              </div>
                              <div>
                                <Label>Section</Label>
                                <Input value={q.section || ""} onChange={(e) => setEditMockQuestions(prev => prev.map((p, i) => i === index ? { ...p, section: e.target.value } : p))} className="mt-1" placeholder="e.g. Physics" />
                              </div>
                              <div>
                                <Label>Option A</Label>
                                <Input value={q.optionA || ""} onChange={(e) => setEditMockQuestions(prev => prev.map((p, i) => i === index ? { ...p, optionA: e.target.value } : p))} className="mt-1" />
                              </div>
                              <div>
                                <Label>Option B</Label>
                                <Input value={q.optionB || ""} onChange={(e) => setEditMockQuestions(prev => prev.map((p, i) => i === index ? { ...p, optionB: e.target.value } : p))} className="mt-1" />
                              </div>
                              <div>
                                <Label>Option C</Label>
                                <Input value={q.optionC || ""} onChange={(e) => setEditMockQuestions(prev => prev.map((p, i) => i === index ? { ...p, optionC: e.target.value } : p))} className="mt-1" />
                              </div>
                              <div>
                                <Label>Option D</Label>
                                <Input value={q.optionD || ""} onChange={(e) => setEditMockQuestions(prev => prev.map((p, i) => i === index ? { ...p, optionD: e.target.value } : p))} className="mt-1" />
                              </div>
                              <div>
                                <Label>Correct Answer</Label>
                                <select value={q.correctAnswer || "A"} onChange={(e) => setEditMockQuestions(prev => prev.map((p, i) => i === index ? { ...p, correctAnswer: e.target.value } : p))} className="mt-1 border border-input bg-background px-3 py-2 rounded-md shadow-sm focus-visible:ring-1 focus-visible:ring-ring">
                                  <option value="A">A</option>
                                  <option value="B">B</option>
                                  <option value="C">C</option>
                                  <option value="D">D</option>
                                </select>
                              </div>
                            </div>
                            <div className="flex justify-end gap-2">
                              <button type="button" onClick={() => setEditMockQuestions(prev => prev.filter((_, i) => i !== index))} className="text-xs text-muted-foreground hover:text-destructive">Remove</button>
                            </div>
                          </div>
                        ))}
                        <button type="button" onClick={() => setEditMockQuestions([...editMockQuestions, { question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctAnswer: "A", section: "" }])} className="text-xs text-primary underline hover:text-primary/80">Add Question</button>
                      </div>
                    </div>

                    <div className="flex items-end gap-2">
                      <Button type="button" onClick={cancelEditMock} variant="outline">Cancel</Button>
                      <Button type="submit" disabled={updateMockTest.isPending || uploading} data-testid="button-save-mock">
                        {updateMockTest.isPending ? "Saving..." : "Save Changes"}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
              {/* Mock tests table */}
              <div className="bg-card border border-card-border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="text-left px-4 py-3">Title</th>
                      <th className="text-left px-4 py-3 hidden sm:table-cell">Section</th>
                      <th className="text-left px-4 py-3 hidden sm:table-cell">Subject</th>
                      <th className="text-left px-4 py-3 hidden md:table-cell">Duration</th>
                      <th className="text-left px-4 py-3 hidden md:table-cell">Questions</th>
                      <th className="text-left px-4 py-3">Access</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(mockTests ?? []).map((test) => (
                      <tr key={test.id} className="hover:bg-muted/40 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground">{test.title}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{test.section}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{test.subject}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{test.duration} min</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{test.questionCount}</td>
                        <td className="px-4 py-3">
                          {test.isFree === 1 ? (
                            <Badge className="bg-green-100 text-green-700 text-xs">Free preview</Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">Follows folder</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button onClick={() => openEditMock(test)} className="text-primary hover:text-primary/80 transition-colors" data-testid={`button-edit-mock-${test.id}`}>
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleDeleteMockTest(test.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(mockTests ?? []).length === 0 && (
                      <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No mock tests yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Folders (premium mock-test bundles) */}
          {activeTab === "folders" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-serif text-2xl font-bold">Folders</h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Premium mock-test bundles keyed by section. Mark a folder paid to lock its tests
                    behind a Razorpay purchase; keep some tests as free previews.
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={loadFolders}>Refresh</Button>
              </div>

              {/* Add / upsert folder */}
              <div className="bg-card border border-card-border rounded-xl p-6 mb-6">
                <h2 className="font-semibold mb-4 flex items-center gap-2">
                  <FolderIcon className="h-4 w-4" /> {folderRows.some((f) => f.section === folderForm.section) ? "Update" : "Add"} Folder
                </h2>
                <form onSubmit={handleAddFolder} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="folder-section">Section / Exam *</Label>
                    <Input id="folder-section" placeholder="e.g. JEE, CBSE, CUET" value={folderForm.section} onChange={(e) => setFolderForm((f) => ({ ...f, section: e.target.value }))} className="mt-1" required />
                    <datalist id="folder-section-list">
                      {folderRows.map((f) => <option key={f.section} value={f.section} />)}
                    </datalist>
                  </div>
                  <div>
                    <Label htmlFor="folder-title">Display Name</Label>
                    <Input id="folder-title" placeholder="Optional name shown to users" value={folderForm.title} onChange={(e) => setFolderForm((f) => ({ ...f, title: e.target.value }))} className="mt-1" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="folder-desc">Description</Label>
                    <Input id="folder-desc" placeholder="What this pack covers" value={folderForm.description} onChange={(e) => setFolderForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <input id="folder-paid" type="checkbox" checked={folderForm.isPaid} onChange={(e) => setFolderForm((f) => ({ ...f, isPaid: e.target.checked }))} className="h-4 w-4 rounded accent-emerald-600" />
                    <label htmlFor="folder-paid" className="text-sm text-muted-foreground">This folder is paid (premium)</label>
                  </div>
                  <div>
                    <Label htmlFor="folder-price">Price (₹) *</Label>
                    <Input id="folder-price" type="number" min="1" placeholder="e.g. 299" value={folderForm.price} onChange={(e) => setFolderForm((f) => ({ ...f, price: e.target.value }))} className="mt-1" required={folderForm.isPaid} />
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit">{folderRows.some((f) => f.section === folderForm.section) ? "Save Changes" : "Add Folder"}</Button>
                  </div>
                </form>
              </div>

                  <div className="bg-card border border-card-border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="text-left px-4 py-3">Section</th>
                      <th className="text-left px-4 py-3 hidden sm:table-cell">Display Name</th>
                      <th className="text-left px-4 py-3 hidden sm:table-cell">Description</th>
                      <th className="text-left px-4 py-3">Type</th>
                      <th className="text-left px-4 py-3 hidden md:table-cell">Price</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {allSections.map((section) => {
                      const row = folderMap.get(section);
                      return (
                        <tr key={section} className="hover:bg-muted/40 transition-colors">
                          <td className="px-4 py-3 font-medium text-foreground">{section}</td>
                          <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{row?.title || "—"}</td>
                          <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell max-w-xs truncate">{row?.description || "—"}</td>
                          <td className="px-4 py-3">
                            {row?.isPaid === 1 ? (
                              <Badge className="bg-amber-100 text-amber-700"><Crown className="h-3 w-3 mr-1" /> Paid</Badge>
                            ) : (
                              <Badge className="bg-green-100 text-green-700">Free</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{row?.isPaid === 1 ? `₹${row.price ?? 0}` : "—"}</td>
                          <td className="px-4 py-3">
                            {row ? (
                              <>
                                <button onClick={() => openEditFolder(row)} className="text-primary hover:text-primary/80 transition-colors"><Edit2 className="h-4 w-4" /></button>
                                <button onClick={() => handleDeleteFolder(row.section)} className="ml-2 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="h-4 w-4" /></button>
                              </>
                            ) : (
                              <button
                                onClick={() => setFolderForm(f => ({ ...f, section }))}
                                className="text-primary hover:text-primary/80 transition-colors text-xs font-medium"
                              >
                                Configure
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {allSections.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">{folderLoading ? "Loading..." : "No sections found."}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Edit folder form */}
              {editingFolder && (
                <div className="bg-card border border-primary/50 rounded-xl p-6 mt-6">
                  <h2 className="font-semibold mb-4 flex items-center gap-2"><Edit2 className="h-4 w-4" /> Edit Folder: {editingFolder.section}</h2>
                  <form onSubmit={handleSaveFolder} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="ef-title">Display Name</Label>
                      <Input id="ef-title" value={editFolderForm.title} onChange={(e) => setEditFolderForm((f) => ({ ...f, title: e.target.value }))} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="ef-price">Price (₹)</Label>
                      <Input id="ef-price" type="number" min="0" value={editFolderForm.price} onChange={(e) => setEditFolderForm((f) => ({ ...f, price: e.target.value }))} className="mt-1" />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="ef-desc">Description</Label>
                      <Input id="ef-desc" value={editFolderForm.description} onChange={(e) => setEditFolderForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" />
                    </div>
                    <div className="flex items-center gap-2">
                      <input id="ef-paid" type="checkbox" checked={editFolderForm.isPaid} onChange={(e) => setEditFolderForm((f) => ({ ...f, isPaid: e.target.checked }))} className="h-4 w-4 rounded accent-emerald-600" />
                      <label htmlFor="ef-paid" className="text-sm text-muted-foreground">This folder is paid (premium)</label>
                    </div>
                    <div className="sm:col-span-2 flex items-end gap-2">
                      <Button type="button" onClick={() => setEditingFolder(null)} variant="outline">Cancel</Button>
                      <Button type="submit">Save Changes</Button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* References (Wikipedia-style multi-page articles) */}
          {activeTab === "references" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-serif text-2xl font-bold">Articles</h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Upload a JSON file per topic. Each file creates one multi-page article
                    (title, description, keywords, and a "pages" array) that appears publicly.
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={loadRefs}>Refresh</Button>
              </div>

              {/* Upload form */}
              <div className="bg-card border border-card-border rounded-xl p-6 mb-6">
                <h2 className="font-semibold mb-4 flex items-center gap-2">
                  <BookOpen className="h-4 w-4" /> Add Article
                </h2>
                <form onSubmit={handleAddRef} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="ref-title">Title</Label>
                      <Input id="ref-title" placeholder="e.g. Photosynthesis" value={refForm.title} onChange={(e) => setRefForm((f) => ({ ...f, title: e.target.value }))} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="ref-slug">Slug (URL)</Label>
                      <Input id="ref-slug" placeholder="photosynthesis" value={refForm.slug} onChange={(e) => setRefForm((f) => ({ ...f, slug: e.target.value }))} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="ref-desc">Description</Label>
                      <Input id="ref-desc" placeholder="One line summary" value={refForm.description} onChange={(e) => setRefForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="ref-keywords">Keywords (comma separated)</Label>
                      <Input id="ref-keywords" placeholder="plant, energy, chlorophyll" value={refForm.keywords} onChange={(e) => setRefForm((f) => ({ ...f, keywords: e.target.value }))} className="mt-1" />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="ref-json">Article JSON File *</Label>
                    <Input
                      id="ref-json"
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setRefJsonFile(file);
                        if (file) handleRefParse(file);
                      }}
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Required fields: "title", "slug", "description", "keywords", and a "pages" array.
                      Each page: "heading", "content", optional "image", "imageCaption", "facts".
                    </p>
                    <details className="mt-2">
                      <summary className="text-xs text-primary cursor-pointer hover:underline">View JSON example</summary>
                      <pre className="mt-2 bg-muted rounded-lg p-3 text-xs overflow-x-auto text-muted-foreground">{`{
  "title": "Photosynthesis",
  "slug": "photosynthesis",
  "description": "How plants convert light into energy.",
  "keywords": "plant, energy, chlorophyll, oxygen",
  "pages": [
    {
      "heading": "Overview",
      "content": "Photosynthesis is the process...",
      "image": "https://.../photo.jpg",
      "imageCaption": "A leaf capturing sunlight",
      "facts": ["Discovered in the 1700s", "Releases oxygen"]
    },
    { "heading": "The Light Reactions", "content": "..." }
  ]
}`}</pre>
                    </details>
                  </div>

                  {refParsed && (
                    <div className="text-xs text-green-600">
                      Parsed "{refParsed.title ?? "?"}" with {refParsed.pages?.length ?? 0} page{refParsed.pages?.length === 1 ? "" : "s"}.
                    </div>
                  )}

                  <div className="flex justify-end">
                    <Button type="submit" disabled={refSubmitting || !refParsed}>
                      {refSubmitting ? "Publishing..." : "Publish Article"}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Articles table */}
              <div className="bg-card border border-card-border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="text-left px-4 py-3">Title</th>
                      <th className="text-left px-4 py-3 hidden sm:table-cell">Slug</th>
                      <th className="text-left px-4 py-3 hidden md:table-cell">Pages</th>
                      <th className="text-left px-4 py-3 hidden md:table-cell">Keywords</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {refRows.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/40 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground">{row.title}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">/references/{row.slug}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{row.pageCount} page{row.pageCount !== 1 ? "s" : ""}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell max-w-[200px] truncate">{row.keywords || "—"}</td>
                        <td className="px-4 py-3">
                          <Link href={`/references/${row.slug}`} target="_blank" className="text-primary hover:text-primary/80 transition-colors">View</Link>
                          <button onClick={() => handleDeleteRef(row.slug)} className="ml-3 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="h-4 w-4" /></button>
                        </td>
                      </tr>
                    ))}
                    {refRows.length === 0 && (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">{refLoading ? "Loading..." : "No reference articles yet. Upload a JSON file to create one."}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
