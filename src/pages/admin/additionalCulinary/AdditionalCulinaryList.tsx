import React, { useState, Fragment, useEffect, useRef } from 'react';
import { Edit, Trash2, Plus, ChevronDown, ChevronUp, MoveUpRight, Upload } from 'lucide-react';
import { useAuth } from '../../../contexts/authContextValue';
import { ClipLoader, PuffLoader } from "react-spinners";
import { createAdditionalCulinary, deleteAdditionalCulinary, getAdditionalCulinaries, updateAdditionalCulinary } from '../../../services/culinariesApi';
import toast from 'react-hot-toast';
import { AdditionalCulinary } from '../../../types/culinary';
import { useOverlay } from '../../../contexts/OverlayContext';
import {Link} from 'react-router-dom';
import { storageUrl } from '../../../utils/storageUrl';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { showConfirm } from '../../../utils/confirm';
import { ApiError } from '../../../lib/api';
import { appendImageFile } from '../../../utils/imageFormField';

const AdditionalCulinaryList: React.FC = () => {

  const [additionalCulinaries, setAdditionalCulinaries] = useState<AdditionalCulinary[]>([]);
  const [id, setId] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [image, setImage] = useState< File | string >('');
  const user = useAuth();
  const imageFile = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [selectedRow, setSelectedRow] = useState<number>(0);
  const [isLoadingForm, setIsLoadingForm] = useState<boolean>(false);
  const [error, setError] = useState<Record<string, string[]>>();
  const overlay = useOverlay();
  const handleApiError = useApiErrorHandler();

  const handleReset = () => {
    if(id) {
      setId(0);
    }
    setTitle('');
    setDescription('');
    setPreview('');
    setError({});
    if (imageFile.current) {
      imageFile.current.value = "";
      imageFile.current.type = "text";
      imageFile.current.type = "file";
    }
  }
  
  const getAdditionalCulinariesData = () => {
    setIsLoading(true);
    getAdditionalCulinaries().then(res => setAdditionalCulinaries(res))
    .catch(err => handleApiError(err))
    .finally(() => setIsLoading(false));
  }

  const addAdditionalCulinary = async (): Promise<boolean> => {
    const formBody = new FormData();
    formBody.append('title', title);
    formBody.append('description', description);
    formBody.append('image', image!);
    setIsLoadingForm(true);
    try {
      await createAdditionalCulinary(formBody, user.token as string);
      toast.success("Kuliner khas berhasil ditambahkan.");
      setIsLoadingForm(false);
      getAdditionalCulinariesData();
      handleReset();
      return true;
    } catch (err) {
      if(err instanceof ApiError) setError(err.errors);
      setIsLoadingForm(false);
      toast.error("Kuliner khas gagal ditambahkan.")
      return false;
    }
  }

  const updateAdditionalCulinaryData = async (id: number): Promise<boolean> => {
    const formBody = new FormData();
    formBody.append('title', title);
    formBody.append('description', description);
    appendImageFile(formBody, image);
    setIsLoadingForm(true);
    try {
      await updateAdditionalCulinary(id, formBody, user.token as string);
      setIsLoadingForm(false);
      toast.success("Kuliner khas berhasil diperbarui.");
      getAdditionalCulinariesData();
      handleReset();
      return true;
    } catch (err) {
      if(err instanceof ApiError) setError(err.errors);
      setIsLoadingForm(false);
      toast.error("Kuliner khas gagal diperbarui.")
      return false;
    }
  }

  const deleteAdditionalCulinaryData = async (id: number) => {
    showConfirm({
      title: 'Hapus Kuliner Khas',
      message: 'Apakah Anda yakin ingin menghapus kuliner khas ini?',
      onConfirm: async () => {
        try {
          setIsLoading(true);
          await deleteAdditionalCulinary(id, user.token as string);
          toast.success("Kuliner khas berhasil dihapus.");
          getAdditionalCulinariesData();
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  }

  const deleteError = (key: string) => {
    setError(prev => {
      if(!prev) return;

      const {[key]:_, ...newData} = prev;
      return newData;
    });
  }

  useEffect(()=>{
    getAdditionalCulinariesData();
  },[])

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(preview);
    }
  },[preview])

  useEffect(()=> {
    if(!(overlay.statusDialogForm)) {
      handleReset();
    }
  },[overlay.statusDialogForm])
 
  return (
    <>
      {/* Form CRUD */}
      <div className={`bg-white rounded-lg p-6 left-[20%] translate-x-[-15%] top-[50%] translate-y-[-50%] sm:left-[50%] sm:translate-x-[-50%] xl:left-[55%] xl:translate-x-[-40%] z-10 shadow-lg ${overlay.statusDialogForm && overlay.status ? "fixed" : "hidden"}`}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        let addAddCulinary = false;
        let updateAddCulinary = false;
        if(id) {
          updateAddCulinary = await updateAdditionalCulinaryData(id);
        } else {
          addAddCulinary = await addAdditionalCulinary();
        }
        if(addAddCulinary || updateAddCulinary) {
          overlay.changeStatusDialogForm(false);
          overlay.changeStatus(false);
        }
      }}>
        <div className="flex flex-col gap-4">
            <div>
              <span className="font-bold text-xl">Data Kuliner Khas</span>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nama Kuliner *
              </label>
              <input
                type="text"
                name="title"
                value={title}
                onChange={(e) => {
                  deleteError("title");
                  setTitle(e.target.value);
                }}
                className={`w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${error && error["title"] && "border-red-600"}`}
                required
                placeholder="Masukkan nama kuliner khas"
              />
              <span className="text-sm text-red-600">{error && error["title"] && `*${error["title"]}`.replace("title", "Kuliner khas")}</span>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gambar *
              </label>
              <div className="flex flex-col gap-4">
                {preview || id && image  ? (
                  <img
                    src={preview ? preview : storageUrl(image as string)}
                    alt="Pratinjau gambar utama"
                    className={`h-32 w-full md:w-56 object-cover rounded border border-gray-200 ${error && error["image"] && "border-red-600"}`}
                  />
                ) : (
                  <div className="h-32 w-full md:w-56 flex items-center justify-center rounded border border-dashed border-gray-300 text-gray-400 text-sm">
                    Belum ada gambar
                  </div>
                )}
                <span className="text-sm text-red-600">{error && error["image"] && '*'+error["image"].map(val => {
                  let message = '';
                  if(val.includes('jpg, jpeg, webp') || val.includes('max')) {
                    message += "Ekstensi gambar tidak sesuai;";
                  }
                  if(val.includes('1024 KB') || val.includes('size')) {
                    message += "Ukuran gambar lebih dari 1 MB;";
                  }
                  if(val.includes('wajib')) {
                    message += "Gambar wajib diisi;";
                  }
                  return message;
                }).join(" ").trim()}
                </span>
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md cursor-pointer transition-colors w-fit">
                  <Upload className="h-4 w-4" />
                  <span>{image ? 'Ganti gambar' : 'Unggah gambar'}</span>
                  <input
                    type="file"
                    name="image"
                    accept="image/jpeg,image/webp"
                    ref={el => {
                      if(!el) {
                        return;
                      }

                      imageFile.current = el;

                      if(typeof image !== "string") {
                        const dt = new DataTransfer();
                        dt.items.add(image);

                        imageFile.current.files = dt.files;
                      }
                    }}
                    onChange={(e) => {
                        deleteError("image");
                        const target = e.target as HTMLInputElement & {
                          files: FileList;
                        }
                        setImage(target.files[0]);
                        const objectUrl = URL.createObjectURL(target.files[0]);
                        setPreview(objectUrl);
                    }}
                    className="hidden"
                  />
                </label>
                {!id ? (
                  <p className="text-xs text-gray-500">Wajib diisi untuk spot foto baru. Maks 1 MB. Format: JPG, JPEG, WebP.</p>
                ) : (
                  <p className="text-xs text-gray-500">Kosongkan jika tidak ingin mengubah gambar. Format: JPG, JPEG, WebP. Maks 1 MB.</p>
                )}
              </div>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Deskripsi *
              </label>
              <textarea
                  name="description"
                  value={description}
                  onChange={(e) => {
                    deleteError("description");
                    setDescription(e.target.value);
                  }}
                  rows={4}
                  className={`w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${error && error["description"] && "border-red-600"}`}
                  required
                  placeholder="Masukkan deskripsi kuliner khas"
                />
                 <span className="text-sm text-red-600">{error && error["description"] && `*${error["description"]}`.replace("description", "Deskripsi")}</span>
            </div>
            <div className="flex justify-end gap-2">
              <button
              type="button"
              disabled={isLoadingForm}
              onClick={() => {
                overlay.changeStatusDialogForm(false);
                overlay.changeStatus(false);
                handleReset();
              }}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
              >
                Tutup
              </button>
              <button
              type="submit"
              disabled={isLoadingForm}
              className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
              >
                {isLoadingForm ?
                  <>
                    <ClipLoader
                      color={"#ffff"}
                      loading={true}
                      size={20}
                      className="mr-2"
                    />
                    <span>Mengunggah...</span>
                  </>
                  :
                  <>
                    {id ? "Edit Kuliner Khas": "Tambah Kuliner Khas"}
                  </>
                  }
              </button>
            </div>
          </div>
      </form>
      </div>
      <div className="space-y-6 relative">
        {/* Header */}
        <div className="space-y-4 sm:flex sm:justify-between sm:items-center">
          <h1 className="text-2xl font-bold text-gray-800">Manajemen Kuliner Khas</h1>
          <div className="flex flex-col items-end sm:flex-row sm:items-center sm:justify-end gap-2">
            <Link
              to="/kuliner"
              target="_blank"
              className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
            >
              <MoveUpRight className="h-4 w-4" />
              Kunjungi
            </Link>
            <button
              className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
              onClick={()=>{
                setError({});
                overlay.changeStatus(true);
                overlay.changeStatusDialogForm(true);
              }}
            >
            <Plus className="h-4 w-4" />
            Tambah Kuliner Khas
            </button>
          </div>
        </div>

        {/* Additional Culinary Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Kuliner
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Deskripsi
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {!isLoading && additionalCulinaries.map((item) => (
                <Fragment key={`${item.id}-fragment`}>
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <img
                          className="h-12 w-12 rounded-md object-cover"
                          src={storageUrl(item.image)}
                          alt={item.title}
                        />
                        <div className="ml-4 text-sm font-medium text-gray-900">
                          {item.title}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 hidden sm:table-cell">
                      {item.description}
                    </td>
                    <td className="px-6 py-4 text-right text-sm font-medium">
                      <button
                        onClick={()=>setSelectedRow((prev) => prev === item.id ? 0 : item.id)}
                        className="bg-primary hover:bg-primary-dark text-white p-1 rounded-full transition-colors duration-200 sm:hidden"
                      >
                        {selectedRow === item.id 
                        ? 
                        <ChevronUp className="h-4 w-4" />
                        :
                        <ChevronDown className="h-4 w-4" />
                        }
                      </button>
                      <div className="justify-end space-x-2 hidden sm:flex">
                        <button
                          onClick={()=>{
                            setError({});
                            setId(item.id);
                            setTitle(item.title);
                            setDescription(item.description);
                            setImage(item.image);
                            overlay.changeStatusDialogForm(true);
                            overlay.changeStatus(true);
                          }}
                          className="text-indigo-600 hover:text-indigo-900 p-1"
                          title="Edit"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            deleteAdditionalCulinaryData(item.id);
                          }}
                          className="text-red-600 hover:text-red-900 p-1"
                          title="Hapus"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  <tr className={`${selectedRow === item.id ? "" : "hidden"} sm:hidden`}>
                    <td colSpan={3} className="p-0">
                      <table className="w-full">
                        <tbody className="divide-y">
                          <tr className="divide-x">
                            <td className="align-top pr-4 font-semibold pl-2 text-sm">Deskripsi</td>
                            <td className="p-1 text-gray-500 text-sm">
                              {item.description}
                            </td>
                          </tr>
                          <tr className="divide-x">
                            <td className="align-top pr-4 font-semibold pl-2 text-sm">Aksi</td>
                            <td className="px-1 py-2 text-sm font-medium">
                              <div className="justify-start space-x-2">
                                <button
                                  onClick={()=>{
                                    setError({});
                                    setId(item.id);
                                    setTitle(item.title);
                                    setDescription(item.description);
                                    setImage(item.image);
                                    overlay.changeStatusDialogForm(true);
                                    overlay.changeStatus(true);
                                  }}
                                  className="text-indigo-600 hover:text-indigo-900 p-1"
                                  title="Edit"
                                >
                                  <Edit className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    deleteAdditionalCulinaryData(item.id);
                                  }}
                                  className="text-red-600 hover:text-red-900 p-1"
                                  title="Hapus"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </Fragment>
                ))
                }
              </tbody>
            </table>
          </div> 

          {isLoading ? <div className=" flex flex-col items-center py-8">
              <PuffLoader
                color={"#4B5563"}
                loading={isLoading}
                size={40}
                className="mb-6"
              />
              <p className="text-gray-500">Memuat data kuliner khas...</p>
            </div>
            :
            <></>
          }

          {!isLoading && additionalCulinaries.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">Tidak ada kuliner khas yang ditemukan.</p>
            </div>
          )}


        </div>
      </div>
    </>
  );
};

export default AdditionalCulinaryList;